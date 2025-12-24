import Roles from '../../models/roles_models/rolesModel.js'; 


export const createRole = async (req, res) => {
  try {
    const { role_name } = req.body;
    let { status } = req.body;
    status = status ? Number(status) : 1;

    const existingRole = await Roles.findOne({ role_name });
    if (existingRole) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Role already exists', 
      });
    }

    const newRole = new Roles({ role_name, status });
    await newRole.save();

    return res.status(201).json({
      statusCode: 201,
      message: 'Role created successfully',
      data: newRole,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: 'Server error',
      error: error.message,
    });
  }
};

// In your role controller
export const getRoles = async (req, res) => {
  try {
    const roles = await Roles.find().sort({ createdAt: -1 }).lean(); // .lean() for plain JS objects
    
    if (!roles || roles.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No roles found',
        data: []
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Roles fetched successfully',
      data: roles // Ensure this contains your role data
    });

  } catch (error) {
    console.error('Error fetching roles:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};


export const editRoleName = async (req, res) => {
  try {
    const { id, role_name } = req.body; 

    if (!id || !role_name) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Both id and role_name are required',
      });
    }

    const existingRole = await Roles.findOne({ role_name });
    if (existingRole && existingRole._id.toString() !== id) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Role name already exists',
      });
    }

    const updatedRole = await Roles.findByIdAndUpdate(
      id,
      { role_name },
      { new: true }
    );

    if (!updatedRole) {
      return res.status(404).json({
        statusCode: 404,
        message: 'Role not found',
      });
    }

    return res.status(201).json({
      statusCode: 201,
      message: 'Role name updated successfully',
      data: updatedRole,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: 'Server error',
      error: error.message,
    });
  }
};

export const deleteRole = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({
        statusCode: 400,
        message: 'Role id is required',
      });
    }

    const role = await Roles.findById(id);
    if (!role) {
      return res.status(404).json({
        statusCode: 404,
        message: 'Role not found',
      });
    }

    role.status = 3;
    await role.save();

    return res.status(201).json({
      statusCode: 201,
      message: 'Role soft-deleted successfully (status set to 3)',
      data: role,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: 'Server error',
      error: error.message,
    });
  }
};

