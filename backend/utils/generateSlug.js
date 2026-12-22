const slugify = require('slugify');

const generateUniqueSlug = async (Model, title, excludeId = null) => {
  const baseSlug =
    slugify(String(title || 'event'), {
      lower: true,
      strict: true,
      trim: true,
    }) || 'event';

  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const query = { slug };
    if (excludeId) {
      query._id = { $ne: excludeId };
    }
    const existing = await Model.findOne(query).select('_id').lean();
    if (!existing) {
      return slug;
    }
    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
};

module.exports = generateUniqueSlug;
