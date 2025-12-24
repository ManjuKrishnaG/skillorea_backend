import UserPermissionFunctionality from "../../models/menus_models/menuFunctionalities.js";
import Menu from "../../models/menus_models/menusModel.js";
import MenuPackage from "../../models/menus_models/packageMenuModel.js";
import RolesMenuPermission from "../../models/menus_models/roles_menu_permission_Model.js";
import User_functionality_permission from "../../models/menus_models/user_functionality_permission_model.js";


export const addMenuFunctionalities = async (req, res) => {
  let { menu_id, functionality_name } = req.body;

  if (!menu_id) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'menu_id is required'
    });
  }
   if (typeof functionality_name === 'string') {
    try {
      functionality_name = JSON.parse(functionality_name);
    } catch (err) {
      return res.status(400).json({
        status: 'error',
        statusCode: 400,
        message: 'Invalid functionality_name format'
      });
    }
  }

  if (!functionality_name || !Array.isArray(functionality_name) || functionality_name.length === 0) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'functionality_name is required and must be a non-empty array'
    });
  }

  try {
    const allFuncs = await UserPermissionFunctionality.find({ menuId: menu_id });

    const saved = [];
    const reactivated = [];
    const softDeleted = [];

    // Step 1: Add or Reactivate
    for (const funcName of functionality_name) {
      const existing = allFuncs.find(f => f.functionalityname === funcName);

      if (existing) {
        if (existing.status !== 1) {
          existing.status = 1;
          await existing.save();
          reactivated.push(funcName);
        }
        continue; // already exists
      }

      const newFunc = new UserPermissionFunctionality({
        menuId: menu_id,
        functionalityname: funcName,
        status: 1
      });

      const savedFunc = await newFunc.save();
      if (savedFunc) saved.push(funcName);
    }

    // Step 2: Soft delete the ones not in new list
    for (const existing of allFuncs) {
      if (!functionality_name.includes(existing.functionalityname)) {
        if (existing.status !== 2) {
          existing.status = 2;
          await existing.save();
          softDeleted.push(existing.functionalityname);
        }
      }
    }

    return res.status(200).json({
      status: 'success',
      statusCode: 200,
      message: 'Functionality list updated',
      added: saved,
      reactivated,
      softDeleted,
      finalList: functionality_name
    });

  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: error.message
    });
  }
};



export const hideMenuFunctionalities = async (req, res) => {
  const { menu_id, functionality_name } = req.body;

  if (!menu_id) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'menu_id is required'
    });
  }

  if (!functionality_name || !Array.isArray(functionality_name) || functionality_name.length === 0) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'functionality_name is required and must be a non-empty array'
    });
  }

  try {
    const hideFunctionality = await UserPermissionFunctionality.updateMany({
      menuId: menu_id,
      functionalityname: { $in: functionality_name },
    }, {
      $set : {
        status : 3
      }
    });

    return res.status(200).json({
      status: 'success',
      statusCode: 201,
      message: 'Functionality processing completed',
      hiddenFunctionality: hideFunctionality.modifiedCount
    });

  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: error.message
    });
  }
}

export const softDeleteMenuFunctionalities = async (req, res) => {
  const { menu_id, functionality_name } = req.body;

  if (!menu_id) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'menu_id is required'
    });
  }

  if (!functionality_name || !Array.isArray(functionality_name) || functionality_name.length === 0) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'functionality_name is required and must be a non-empty array'
    });
  }

  try {
    const hideFunctionality = await UserPermissionFunctionality.updateMany({
      menuId: menu_id,
      functionalityname: { $in: functionality_name },
    }, {
      $set : {
        status : 3
      }
    });

    return res.status(200).json({
      status: 'success',
      statusCode: 201,
      message: 'Functionality processing completed',
      hiddenFunctionality: hideFunctionality.modifiedCount
    });

  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: error.message
    });
  }
}

export const getMenuFunctionalities = async (req, res) => {
  const { menu_id } = req.body;

  if(!menu_id) {
    return res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'menu_id is required'
    });
  }

  try {
    const functionalities = await UserPermissionFunctionality.find({ menuId: menu_id, status: 1 });

    if(!functionalities) {
      return res.status(400).json({
        status: 'not found',
        statusCode: 400,
        message: 'No functionalities found for this menu',
      });
    }

    return res.status(200).json({
      status: 'success',
      statusCode: 201,
      message: 'Functionality processing completed',
      data : functionalities
    });
  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: error.message
    })
  }
}

export const addMenuForUser = async (req, res) => {
  const { user_id, role_id, menu_ids } = req.body;

  if (!role_id) {
    return res.status(400).json({ status: 'error', statusCode: 400, message: 'role_id is required' });
  }
  if (!user_id) {
    return res.status(400).json({ status: 'error', statusCode: 400, message: 'user_id is required' });
  }
  if (!Array.isArray(menu_ids)) {
    return res.status(400).json({ status: 'error', statusCode: 400, message: 'menu_ids must be an array' });
  }

  try {
    // Get all menus for the role
    const allMenus = await Menu.find({ roleId: role_id });
    const flatMenuItems = [];

    // Flatten all menu items (main menus, submenus, branches)
    for (const menu of allMenus) {
      flatMenuItems.push({ _id: menu._id, level: 'main' });

      for (const submenu of menu.submenus || []) {
        flatMenuItems.push({ _id: submenu._id, level: 'submenu', parent: menu._id });

        for (const branch of submenu.branches || []) {
          flatMenuItems.push({ _id: branch._id, level: 'branch', parent: submenu._id });
        }
      }
    }

    // Get existing permissions for the user
    const existingPermissions = await RolesMenuPermission.find({ userId: user_id });

    // Create a map of existing permissions for quick lookup
    const existingPermissionMap = new Map();
    for (const perm of existingPermissions) {
      existingPermissionMap.set(perm.menuId.toString(), perm);
    }

    const grantedMenus = [];
    const restrictedMenus = [];

    // Process each menu item
    for (const item of flatMenuItems) {
      const itemId = item._id.toString();
      const isInMenuIds = menu_ids.includes(itemId);

      if (existingPermissionMap.has(itemId)) {
        // Permission exists — update active status
        const existing = existingPermissionMap.get(itemId);
        if (existing.active !== isInMenuIds) {
          existing.active = isInMenuIds;
          await existing.save();
        }
      } else {
        // Create new permission if menu is granted
        if (isInMenuIds) {
          await RolesMenuPermission.create({
            userId: user_id,
            menuId: item._id,
            active: true,
          });
        }
      }

      // Track updated items for response
      if (isInMenuIds) {
        grantedMenus.push(itemId);
      } else {
        restrictedMenus.push(itemId);
      }
    }

    return res.status(200).json({
      statusCode: 201,
      status: 'success',
      message: 'Menu permissions updated for the user.',
      grantedMenus,
      restrictedMenus,
      summary: {
        grantedCount: grantedMenus.length,
        restrictedCount: restrictedMenus.length,
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      status: 'error',
      message: 'Internal server error',
      error: error.message
    });
  }
};


export const addMenuForPackage = async (req, res) => {
  try {
    const { package_name, menu_ids } = req.body;

    if (!package_name) {
      return res.status(400).json({
        statusCode: 400,
        message: "Package name is required",
      });
    }

    let menuIds;

    if (typeof menu_ids === "string") {
      try {
        const parsed = JSON.parse(menu_ids);

        if (!Array.isArray(parsed)) {
          return res.status(400).json({
            statusCode: 400,
            message: "menu_ids must be an array",
          });
        }

        menuIds = parsed;
      } catch (error) {
        return res.status(400).json({
          statusCode: 400,
          message: "Invalid JSON format for menu_ids",
        });
      }
    }
    else if (Array.isArray(menu_ids)) {
      menuIds = menu_ids;
    }
    else {
      return res.status(400).json({
        statusCode: 400,
        message: "menu_ids must be an array or JSON string",
      });
    }

    if (!menuIds.length) {
      return res.status(400).json({
        statusCode: 400,
        message: "menu_ids cannot be empty",
      });
    }

    menuIds = [...new Set(menuIds)];

    const updatedMapping = await MenuPackage.findOneAndUpdate(
      { package_name },
      { $addToSet: { menuIds: { $each: menuIds } } },
      { new: true, upsert: true }
    );

    return res.status(201).json({
      statusCode: 201,
      message: "Menu IDs added successfully",
      data: updatedMapping,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};




export const updateFunctionalityForUser = async (req, res) => {
  const { user_id, menu_id, functionality_id } = req.body;

  if (!user_id || !menu_id) {
    return res.status(400).json({ status: 'error', message: 'user_id and menu_id are required' });
  }

  const selectedFuncs = Array.isArray(functionality_id) ? functionality_id : [functionality_id];

  try {
    // Get all current permissions for this user + menu
    const existingPermissions = await User_functionality_permission.find({ userId: user_id, menuId: menu_id });

    const existingIds = existingPermissions.map(p => p.functionality_id.toString());

    // 1. Activate or insert selected functionality_ids
    for (const funcId of selectedFuncs) {
      const existing = existingPermissions.find(p => p.functionality_id.toString() === funcId);
      if (existing) {
        if (!existing.active) {
          existing.active = true;
          await existing.save();
        }
      } else {
        await User_functionality_permission.create({
          userId: user_id,
          menuId: menu_id,
          functionality_id: funcId,
          active: true
        });
      }
    }

    // 2. Deactivate all other functionalities that are not in selectedFuncs
    const toDeactivate = existingPermissions.filter(
      p => !selectedFuncs.includes(p.functionality_id.toString())
    );

    for (const perm of toDeactivate) {
      if (perm.active) {
        perm.active = false;
        await perm.save();
      }
    }

    return res.status(200).json({
      statusCode : 201,
      status: 'success',
      message: 'Functionality permissions updated successfully',
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      statusCode : 500,
      status: 'error',
      message: 'Something went wrong',
      error: error.message
    });
  }
};

