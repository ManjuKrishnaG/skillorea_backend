import DeclineReasons from "../../models/super_admin_models/doctor/decline/declineReasons.model.js";

export const addDeclineReasons = async (req, res) => {
  const { category, reason } = req.body;

  if (!category || !Array.isArray(reason) || reason.length === 0) {
    return res.status(400).json({ message: "Category and at least one reason are required." });
  }

  try {
    const trimmedCategory = category.trim();

    const existing = await DeclineReasons.findOne({ category: trimmedCategory });
    if (existing) {
      existing.reason.push(...reason.map(r => r.trim()));
      await existing.save();
      return res.status(200).json({
        statusCode:201,
        message: "Decline reasons updated successfully.",
        data: existing
      });
    }

    const newDeclineReasons = await DeclineReasons.create({
      category: trimmedCategory,
      reason: reason.map(r => r.trim())
    });

    return res.status(201).json({
      statusCode:201,
      message: "Decline reasons added successfully.",
      data: newDeclineReasons
    });
  } catch (error) {
    console.error("Error adding decline reasons:", error);
    return res.status(500).json({ statusCode:500, message: error.message });
  }
};


export const getDeclineReasons = async (req, res) => {
  try {
    const declineReasons = await DeclineReasons.find({_id:req.body.id});
    return res.status(200).json({
      statusCode:201,
      message: "Decline reasons fetched successfully.",
      data: declineReasons
    });
  } catch (error) {
    console.error("Error fetching decline reasons:", error);
    return res.status(500).json({ statusCode:500, message: error.messge});
  }
}