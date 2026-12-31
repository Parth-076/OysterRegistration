const Event = require('../models/Event');
const Registration = require('../models/Registration');

const getDashboardStats = async (_req, res, next) => {
  try {
    const [
      totalEvents,
      activeEvents,
      upcomingEvents,
      totalRegistrations,
      recentRegistrations,
      topEventsAggregation,
      timelineAggregation,
    ] = await Promise.all([
      Event.countDocuments(),
      Event.countDocuments({ eventStatus: 'upcoming', registrationStatus: 'open', isPublished: true }),
      Event.countDocuments({ eventStatus: 'upcoming' }),
      Registration.countDocuments({ registrationStatus: { $nin: ['cancelled', 'pending'] } }),
      Registration.find({ registrationStatus: { $ne: 'pending' } })
        .populate('eventId', 'title slug eventDate')
        .sort({ registeredAt: -1 })
        .limit(8)
        .lean(),
      Registration.aggregate([
        { $match: { registrationStatus: { $nin: ['cancelled', 'pending'] } } },
        { $group: { _id: '$eventId', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
        {
          $lookup: {
            from: 'events',
            localField: '_id',
            foreignField: '_id',
            as: 'event',
          },
        },
        { $unwind: '$event' },
        {
          $project: {
            _id: 0,
            eventId: '$_id',
            title: '$event.title',
            slug: '$event.slug',
            maxParticipants: '$event.maxParticipants',
            count: 1,
          },
        },
      ]),
      Registration.aggregate([
        {
          $match: {
            registrationStatus: { $nin: ['cancelled', 'pending'] },
            registeredAt: {
              $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
            },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$registeredAt' },
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalEvents,
          activeEvents,
          upcomingEvents,
          totalRegistrations,
        },
        recentRegistrations,
        registrationsByEvent: topEventsAggregation,
        registrationsTimeline: timelineAggregation.map((item) => ({
          date: item._id,
          count: item.count,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getDashboardStats,
};
