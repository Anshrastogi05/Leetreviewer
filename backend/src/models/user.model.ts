import {
  model,
  Schema,
  type HydratedDocument,
  type Model,
} from "mongoose";

export interface IUserSubscription {
  plan: "free" | "pro" | "premium";
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  status: "active" | "trialing" | "past_due" | "canceled" | "inactive";
}

export interface IUserUsage {
  reviewsToday: number;
  lastResetDate: string;
  totalReviews: number;
}

export interface IUser {
  supabaseId: string;
  email: string;
  name: string;
  avatarUrl: string;
  subscription: IUserSubscription;
  usage: IUserUsage;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserMethods {
  getDailyLimit: () => number;
  resetDailyUsageIfNeeded: () => Promise<void>;
  canReview: () => boolean;
}

export interface UserModel extends Model<IUser, Record<string, never>, UserMethods> {}

export type UserDocument = HydratedDocument<IUser, UserMethods>;

const userSchema = new Schema<IUser, UserModel, UserMethods>(
  {
    supabaseId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true },
    name: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    subscription: {
      plan: { type: String, enum: ["free", "pro", "premium"], default: "free" },
      stripeCustomerId: { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd: { type: Date, default: null },
      cancelAtPeriodEnd: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ["active", "trialing", "past_due", "canceled", "inactive"],
        default: "inactive",
      },
    },
    usage: {
      reviewsToday: { type: Number, default: 0 },
      lastResetDate: { type: String, default: "" },
      totalReviews: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

const PLAN_LIMITS: Record<IUserSubscription["plan"], number> = {
  free: 50,
  pro: 50,
  premium: Infinity,
};

userSchema.methods.getDailyLimit = function getDailyLimit(): number {
  return PLAN_LIMITS[this.subscription.plan] ?? 50;
};

userSchema.methods.resetDailyUsageIfNeeded = async function resetDailyUsageIfNeeded(): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  if (this.usage.lastResetDate !== today) {
    this.usage.reviewsToday = 0;
    this.usage.lastResetDate = today;
    await this.save();
  }
};

userSchema.methods.canReview = function canReview(): boolean {
  const limit = this.getDailyLimit();
  return limit === Infinity || this.usage.reviewsToday < limit;
};

const User = model<IUser, UserModel>("User", userSchema);
export default User;
