export const healthCheck = (req, res) => {
  try {
    res.status(200).json({ status: "success", message: "Backend is healthy", timestamp: new Date().toISOString() });
  }
    catch (error) {
    res.status(500).json({ status: "error", message: "Internal Server Error" });
    console.error(`Error: ${error.message}`);
  }
}