import { Schema, model } from 'mongoose';

const activitySchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  team: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
  type: { type: String, required: true, trim: true },
  minutes: { type: Number, required: true, min: 1 },
  points: {
    type: Number,
    required: true,
    min: 0,
    validate: {
      validator: function (this: { minutes: number }, points: number) {
        return points === this.minutes;
      },
      message: 'Activity points must equal activity minutes',
    },
  },
  occurredAt: { type: Date, required: true },
});

export const Activity = model('Activity', activitySchema);
