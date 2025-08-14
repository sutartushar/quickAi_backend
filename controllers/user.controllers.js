import sql from "../configs/db.configs.js";

 const getUserCreations = async (req, res) => {
  try {
    const { userId } = req.auth();

    const creations = await sql`
      SELECT * FROM creations
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;

    res.status(200).json({
      success: true,
      creations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: `Failed to fetch creations : ${error.message}`,
    });
  }
};

export default getUserCreations;