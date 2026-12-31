import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { seed } from '../src/scripts/seed.js';
import { Activity, Team, User, Workout } from '../src/models/index.js';

let mongo: MongoMemoryServer;
let previousUri: string | undefined;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  previousUri = process.env.MONGODB_URI;
  process.env.MONGODB_URI = mongo.getUri();
  await mongoose.connect(mongo.getUri());
}, 60_000);
afterAll(async () => {
  await mongoose.disconnect();
  if (previousUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = previousUri;
  await mongo.stop();
});
beforeEach(async () => {
  await Promise.all([Activity.deleteMany({}), Team.deleteMany({}), User.deleteMany({}), Workout.deleteMany({})]);
});

describe('OctoFit seed relationships', () => {
  it('removes demo users from stale teams even when their team reference is current', async () => {
    const octocats = await Team.create({ name: 'Octocats', mascot: 'Mona', members: [] });
    const staleTeam = await Team.create({ name: 'Stale team', mascot: 'Mona', members: [] });
    const mona = await User.create({
      name: 'Mona',
      email: 'mona@example.com',
      team: octocats._id,
      fitnessGoal: 'endurance',
    });
    await Promise.all([
      Team.updateOne({ _id: octocats._id }, { $addToSet: { members: mona._id } }),
      Team.updateOne({ _id: staleTeam._id }, { $addToSet: { members: mona._id } }),
    ]);

    await mongoose.disconnect();
    await seed();
    await mongoose.connect(mongo.getUri());

    const [seededMona, seededOctocats, remainingStaleTeam] = await Promise.all([
      User.findOne({ email: 'mona@example.com' }),
      Team.findOne({ name: 'Octocats' }),
      Team.findById(staleTeam._id),
    ]);
    expect(seededMona?.team?.toString()).toBe(seededOctocats?._id.toString());
    expect(seededOctocats?.members.map((member) => member.toString())).toContain(mona._id.toString());
    expect(remainingStaleTeam?.members.map((member) => member.toString())).not.toContain(mona._id.toString());
  });
});
