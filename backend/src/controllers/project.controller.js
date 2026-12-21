import projectModel from "../models/project.models.js";
export const createProject = async (req, res) => {
  const { name, description } = req.body;
  const userId = req.user.id;
  const project = await projectModel.create({
    name,
    description,
    userId,
  });
 return res.status(201).json({
    success: true,
    message: "Project created successfully",
    data: project,
  });
}       

export const getProjects = async (req, res) => {
  const userId = req.user.id;
  const projects = await projectModel.find({ userId });
    return res.status(200).json({
    success: true,
    message: "Projects fetched successfully",
    data: projects,
  });
}

export const getProjectById = async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.id;
    const project = await projectModel.findOne({ _id: id, userId });
    if (!project) {
        const err = new Error("Project not found");
        err.statusCode = 404;
        return next(err);
    }
    return res.status(200).json({
    success: true,
    message: "Project fetched successfully",
    data: project,
  });
}

export const updateProject = async (req, res, next) => {
  const { id } = req.params;
  const { name, description, status } = req.body;
    const userId = req.user.id;
   const project = await projectModel.findOneAndUpdate(
  { _id: id, userId },
  { name, description, status },
  { returnDocument: "after", runValidators: true }
);
    if (!project) {
        const err = new Error("Project not found");
        err.statusCode = 404;
        return next(err);
    }
    return res.status(200).json({
    success: true,
    message: "Project updated successfully",
    data: project,
  });
}


export const deleteProject = async (req, res, next) => {
  const { id } = req.params;
  const userId = req.user.id;
    const project = await projectModel.findOneAndDelete({ _id: id, userId });
    if (!project) {
        const err = new Error("Project not found");
        err.statusCode = 404;
        return next(err);
    }
    return res.status(200).json({
    success: true,
    message: "Project deleted successfully",
    data: project,
  });
}