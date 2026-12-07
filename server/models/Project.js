import mongoose from 'mongoose';

export const PROJECT_COLORS = ['slate', 'blue', 'green', 'violet', 'rose', 'teal'];

// "Work" and "work" count as the same name for one user.
export const NAME_COLLATION = { locale: 'en', strength: 2 };

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [40, 'Project name must be at most 40 characters'],
    },
    color: {
      type: String,
      enum: { values: PROJECT_COLORS, message: 'Unknown project color' },
      default: 'slate',
    },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

projectSchema.index({ user: 1, name: 1 }, { unique: true, collation: NAME_COLLATION });

export default mongoose.model('Project', projectSchema);
