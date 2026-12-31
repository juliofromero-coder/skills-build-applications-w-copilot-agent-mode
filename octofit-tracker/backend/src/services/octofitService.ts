import { isValidObjectId } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type ActivityInput = {
  userId: unknown;
  teamId: unknown;
  type: unknown;
  minutes: unknown;
};

type TeamInput = {
  name: unknown;
  mascot: unknown;
  members?: unknown;
};

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function listActivities() {
  return Activity.find().sort({ occurredAt: -1, _id: -1 }).lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'Activity body must be an object');
  const { userId, teamId, type, minutes } = input as ActivityInput;
  if (!isValidObjectId(userId) || !isValidObjectId(teamId)) {
    throw httpError(400, 'A valid userId and teamId are required');
  }
  if (!nonEmptyString(type) || typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw httpError(400, 'Activity type and positive minutes are required');
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw httpError(404, 'The requested user or team was not found');
  if (
    !user.team ||
    user.team.toString() !== team._id.toString() ||
    !team.members.some((memberId) => memberId.toString() === user._id.toString())
  ) {
    throw httpError(400, 'The user must belong to the selected team');
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) throw httpError(400, 'Team body must be an object');
  const { name, mascot } = input as TeamInput;
  const members = input.members === undefined ? [] : input.members;
  if (!nonEmptyString(name) || !nonEmptyString(mascot)) {
    throw httpError(400, 'Team name and mascot are required');
  }
  if (!Array.isArray(members) || !members.every(isValidObjectId)) {
    throw httpError(400, 'Team members must be valid user IDs');
  }
  if (new Set(members).size !== members.length) {
    throw httpError(400, 'Team members must not contain duplicate user IDs');
  }

  const users = members.length ? await User.find({ _id: { $in: members } }).select('_id') : [];
  if (users.length !== members.length) throw httpError(404, 'One or more team members were not found');

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: users.map((user) => user._id),
  });
  const memberIds = users.map((user) => user._id);
  if (memberIds.length) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: { $in: memberIds } },
      { $pull: { members: { $in: memberIds } } },
    );
    await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  }
  return team;
}

export async function getLeaderboard() {
  const [teams, totals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: unknown; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(totals.map(({ _id, totalPoints }) => [String(_id), totalPoints]));
  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(String(team._id)) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

function focusForActivity(type: string) {
  const normalized = type.toLowerCase();
  if (['run', 'running', 'cycle', 'cycling', 'walk', 'walking'].includes(normalized)) return 'endurance';
  if (['strength', 'weights', 'weight training'].includes(normalized)) return 'strength';
  if (['yoga', 'stretch', 'stretching'].includes(normalized)) return 'flexibility';
  return normalized;
}

export async function suggestWorkouts(userEmail: string) {
  const normalizedEmail = userEmail.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).lean();
  if (!user) throw httpError(404, 'User not found');

  const recentActivities = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean();
  const rankedFocuses = [
    ...(nonEmptyString(user.fitnessGoal) ? [user.fitnessGoal.toLowerCase()] : []),
    ...recentActivities.map(({ type }) => focusForActivity(type)),
  ].filter((focus, index, focuses) => focuses.indexOf(focus) === index);

  if (!rankedFocuses.length) return [];
  const workouts = await Workout.find({ focus: { $in: rankedFocuses } }).lean();
  const focusRank = new Map(rankedFocuses.map((focus, index) => [focus, index]));
  workouts.sort((left, right) => (focusRank.get(left.focus) ?? Infinity) - (focusRank.get(right.focus) ?? Infinity));

  return workouts.slice(0, 3).map((workout) => {
    const goalMatch = workout.focus.toLowerCase() === user.fitnessGoal.toLowerCase();
    const activityMatch = recentActivities.find((activity) => focusForActivity(activity.type) === workout.focus.toLowerCase());
    const reason = goalMatch
      ? `Matches your ${user.fitnessGoal} fitness goal.`
      : `Based on your recent ${activityMatch?.type ?? workout.focus} activity.`;
    return { ...workout, reason };
  });
}

export { User };
