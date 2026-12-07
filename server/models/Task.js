import mongoose from 'mongoose';

export const PRIORITIES = ['Low', 'Medium', 'High'];
export const STATUSES = ['todo', 'doing', 'done'];

const subtaskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Subtask title is required'],
    trim: true,
    maxlength: [120, 'Subtask must be at most 120 characters'],
  },
  done: { type: Boolean, default: false },
});

// "#Design Review " -> "design-review"; blanks and duplicates dropped. Non-strings pass through so casting rejects them.
const normalizeTags = (tags) => [
  ...new Set(
    [tags ?? []]
      .flat()
      .map((t) => (typeof t === 'string' ? t.trim().replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase() : t))
      .filter((t) => t !== '' && t != null),
  ),
];

const taskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Description must be at most 1000 characters'],
    },
    priority: {
      type: String,
      enum: { values: PRIORITIES, message: 'Priority must be Low, Medium or High' },
      default: 'Medium',
    },
    dueDate: { type: Date, default: null },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Status must be todo, doing or done' },
      default: 'todo',
    },
    completedAt: { type: Date, default: null },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    tags: {
      type: [{ type: String, maxlength: [24, 'Tags must be at most 24 characters'] }],
      set: normalizeTags,
      validate: { validator: (v) => v.length <= 10, message: 'A task can have at most 10 tags' },
    },
    subtasks: {
      type: [subtaskSchema],
      validate: { validator: (v) => v.length <= 30, message: 'A task can have at most 30 subtasks' },
    },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

// Every task query is scoped to one user and listed newest-first.
taskSchema.index({ user: 1, createdAt: -1 });

// completedAt feeds Insights (weekly chart, streak). It follows status and is never written by the client.
taskSchema.pre('save', function () {
  if (this.isModified('status')) this.completedAt = this.status === 'done' ? new Date() : null;
});

const Task = mongoose.model('Task', taskSchema);

// Tasks saved before statuses existed have `completed: true/false`. Converted once at startup; a no-op afterwards.
export function migrateLegacyTasks() {
  return Task.collection.updateMany({ completed: { $exists: true } }, [
    {
      $set: {
        status: { $cond: ['$completed', 'done', 'todo'] },
        completedAt: { $cond: ['$completed', '$updatedAt', null] },
      },
    },
    { $unset: 'completed' },
  ]);
}

export default Task;
