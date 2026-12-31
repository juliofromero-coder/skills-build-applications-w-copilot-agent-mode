import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});
beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

describe('OctoFit relationships', () => {
  it('rejects explicit null team members', async () => {
    const response = await request(app)
      .post('/api/teams')
      .send({ name: 'Octocats', mascot: 'Mona', members: null });
    expect(response.status).toBe(400);
  });

  it('lists activities from newest to oldest', async () => {
    const team = await Team.create({ name: 'Octocats', mascot: 'Mona', members: [] });
    const user = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      team: team._id,
      fitnessGoal: 'endurance',
    });
    await Team.updateOne({ _id: team._id }, { $addToSet: { members: user._id } });
    await Activity.create([
      {
        user: user._id,
        team: team._id,
        type: 'run',
        minutes: 20,
        points: 20,
        occurredAt: new Date('2026-01-01T10:00:00.000Z'),
      },
      {
        user: user._id,
        team: team._id,
        type: 'cycle',
        minutes: 30,
        points: 30,
        occurredAt: new Date('2026-01-02T10:00:00.000Z'),
      },
    ]);

    const response = await request(app).get('/api/activities');
    expect(response.status).toBe(200);
    expect(response.body.activities.map(({ type }: { type: string }) => type)).toEqual(['cycle', 'run']);
  });

  it('requires activity points to match tracked minutes', () => {
    const activity = new Activity({
      user: new mongoose.Types.ObjectId(),
      team: new mongoose.Types.ObjectId(),
      type: 'run',
      minutes: 30,
      points: 29,
      occurredAt: new Date(),
    });
    expect(activity.validateSync()?.errors.points).toBeDefined();
  });

  it('keeps user and team membership references consistent', async () => {
    const previousTeam = await Team.create({ name: 'Previous team', mascot: 'Mona', members: [] });
    const user = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      team: previousTeam._id,
      fitnessGoal: 'endurance',
    });
    await Team.updateOne({ _id: previousTeam._id }, { $addToSet: { members: user._id } });

    const response = await request(app)
      .post('/api/teams')
      .send({ name: 'Octocats', mascot: 'Mona', members: [user._id.toString()] });
    expect(response.status).toBe(201);
    const [updatedUser, updatedPreviousTeam, updatedTeam] = await Promise.all([
      User.findById(user._id),
      Team.findById(previousTeam._id),
      Team.findById(response.body.team._id),
    ]);
    expect(updatedUser?.team?.toString()).toBe(response.body.team._id);
    expect(updatedPreviousTeam?.members.map((memberId) => memberId.toString())).not.toContain(user._id.toString());
    expect(updatedTeam?.members.map((memberId) => memberId.toString())).toContain(user._id.toString());

    const otherTeam = await Team.create({ name: 'Robocats', mascot: 'Hubot', members: [] });
    const inconsistentActivity = await request(app).post('/api/activities').send({
      userId: user._id.toString(),
      teamId: otherTeam._id.toString(),
      type: 'run',
      minutes: 30,
    });
    expect(inconsistentActivity.status).toBe(400);
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('matches workout suggestions using a normalized email', async () => {
    await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      fitnessGoal: 'endurance',
    });
    await Workout.create({
      title: 'Intervals',
      focus: 'endurance',
      minutes: 30,
      difficulty: 'moderate',
    });

    const response = await request(app).get('/api/workouts/suggestions/MONA%40EXAMPLE.COM');

    expect(response.status).toBe(200);
    expect(response.body.suggestions[0]).toMatchObject({ title: 'Intervals', focus: 'endurance' });
  });
});
