import { Types } from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function serviceError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function normalized(value: string) {
  return value.trim().toLowerCase();
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) throw serviceError(400, 'Activity details are required');

  const { userId, teamId, type, minutes } = input;
  if (
    !isObjectId(userId)
    || !isObjectId(teamId)
    || typeof type !== 'string'
    || !type.trim()
    || typeof minutes !== 'number'
    || !Number.isInteger(minutes)
    || minutes < 1
  ) {
    throw serviceError(400, 'A valid userId, teamId, type, and positive integer minutes are required');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);
  if (!user) throw serviceError(404, 'User not found');
  if (!team) throw serviceError(404, 'Team not found');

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
  if (!isRecord(input)) throw serviceError(400, 'Team details are required');

  const { name, mascot, members } = input;
  if (typeof name !== 'string' || !name.trim() || typeof mascot !== 'string' || !mascot.trim()) {
    throw serviceError(400, 'A team name and mascot are required');
  }
  if (members !== undefined && !Array.isArray(members)) {
    throw serviceError(400, 'Team members must be an array of user IDs');
  }

  const memberIds = [...new Set(members ?? [])];
  if (!memberIds.every(isObjectId)) {
    throw serviceError(400, 'Every team member must have a valid user ID');
  }

  const memberUsers = memberIds.length
    ? await User.find({ _id: { $in: memberIds.map((id) => new Types.ObjectId(id)) } }).select('_id team').lean()
    : [];
  if (memberUsers.length !== memberIds.length) throw serviceError(404, 'One or more team members were not found');

  const team = await Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberUsers.map((user) => user._id),
  });

  await Promise.all(memberUsers.map(async (user) => {
    if (user.team && user.team.toString() !== team._id.toString()) {
      await Team.updateOne({ _id: user.team }, { $pull: { members: user._id } });
    }
    await User.updateOne({ _id: user._id }, { $set: { team: team._id } });
  }));

  return team;
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('_id name').lean(),
    Activity.aggregate<{ _id: Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(pointTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((team, index) => ({ ...team, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail.trim())) {
    throw serviceError(400, 'A valid user email is required');
  }

  const user = await User.findOne({ email: normalized(userEmail) }).lean();
  if (!user) throw serviceError(404, 'User not found');

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(10).select('type').lean(),
    Workout.find().lean(),
  ]);
  const goal = normalized(user.fitnessGoal);
  const recentActivities = activities.map(({ type }) => normalized(type));
  const aliases: Record<string, string> = {
    cycle: 'endurance',
    run: 'endurance',
    walk: 'endurance',
  };
  const activityFocuses = recentActivities.map((type) => aliases[type] ?? type);

  return workouts
    .map((workout) => {
      const focus = normalized(workout.focus);
      const matchesGoal = focus === goal;
      const activityIndex = activityFocuses.indexOf(focus);
      const reason = matchesGoal
        ? `Recommended for your ${user.fitnessGoal} fitness goal.`
        : activityIndex >= 0
          ? `Suggested based on your recent ${activities[activityIndex].type} activity.`
          : `A suggested workout to support your ${user.fitnessGoal} fitness goal.`;
      return { ...workout, reason, relevance: (matchesGoal ? 2 : 0) + (activityIndex >= 0 ? 1 : 0) };
    })
    .sort((left, right) => right.relevance - left.relevance || left.title.localeCompare(right.title))
    .map(({ relevance: _relevance, ...workout }) => workout);
}

export { User };
