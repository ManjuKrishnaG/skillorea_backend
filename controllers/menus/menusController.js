import Menu from '../../models/menus_models/menusModel.js';
import Role from "../../models/roles_models/rolesModel.js";
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import qs from 'qs';
import RolesMenuPermission from '../../models/menus_models/roles_menu_permission_Model.js';
import user_functionality_permission_model from '../../models/menus_models/user_functionality_permission_model.js';
import UserPermissionFunctionality from '../../models/menus_models/menuFunctionalities.js';
import rolesModel from '../../models/roles_models/rolesModel.js';
import mongoose from 'mongoose';
import Admin from '../../models/admin_models/adminModel.js';
import studentModel from '../../models/student_models/studentModel.js';
import parentModel from '../../models/Parent/parentModel.js';
import SuperAdmin from '../../models/super_admin_model.js';
import CoordinatorModel from '../../models/super_admin_models/sharedModels/coordinatorModel.js';
import TeacherRegister from '../../models/super_admin_models/sharedModels/teacherModel.js';

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const uploadFileToS3 = async (file) => {
  try {
    const uniqueFilename = `menu/${uuidv4()}${path.extname(file.originalname)}`;
    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: uniqueFilename,
      Body: file.buffer,
      ContentType: file.mimetype,
    };

    const command = new PutObjectCommand(params);
    await s3.send(command);

    const s3Url = `https://${process.env.S3_BUCKET_NAME}.s3.amazonaws.com/${uniqueFilename}`;
    return s3Url;
  } catch (err) {
    console.error("S3 Upload Error:", err);
    return '';
  }
};

// Create Menubar

export const createMenu = async (req, res) => {
  try {
    const { title, route = '', roleId, status = 1, type } = req.body;

    const parsedBody = qs.parse(req.body);
    const submenus = parsedBody.submenus || [];

    const files = {};
    (req.files || []).forEach(file => {
      files[file.fieldname] = files[file.fieldname] || [];
      files[file.fieldname].push(file);
    });

    let menuIconUrl = '';
    if (files['menuIcon']?.[0]) {
      menuIconUrl = await uploadFileToS3(files['menuIcon'][0]);
    }

    const role = await Role.findById(roleId);
    if (!role) {
      return res.status(400).json({
        success: false,
        statusCode: 400,
        message: 'Invalid roleId: Role does not exist'
      });
    }

    // 🔹 Find how many menus already exist (for order numbering)
    const menuCount = await Menu.find({
        roleId
    }).countDocuments()

    // ✅ Build submenus with sequential index
    const validatedSubmenus = await Promise.all(
      submenus.map(async (sub, subIndex) => {
        let subIconUrl = '';
        const subIconKey = `subMenuIcons[${subIndex}]`;
        if (files[subIconKey]?.[0]) {
          subIconUrl = await uploadFileToS3(files[subIconKey][0]);
        }

        // ✅ Build branches with sequential index
        const branches = await Promise.all(
          (sub.branches || []).map(async (branch, branchIndex) => {
            const branchIconKey = `branchIcons[${subIndex}][${branchIndex}]`;
            let branchIconUrl = '';
            if (files[branchIconKey]?.[0]) {
              branchIconUrl = await uploadFileToS3(files[branchIconKey][0]);
            }

            if (!branch.title?.trim() && !branchIconUrl) return null;

            return {
              title: branch.title || '',
              route: branch.route || '',
              icon: branchIconUrl || '',
              order: branchIndex, // 👈 always 0,1,2
              status: branch.status || 1,
              type : branch.type || ""
            };
          })
        );

        const validBranches = branches.filter(Boolean);

        if (!sub.title?.trim() && !subIconUrl && validBranches.length === 0) return null;

        return {
          title: sub.title || '',
          route: sub.route || '',
          icon: subIconUrl,
          order: subIndex, // 👈 always 0,1,2
          status: sub.status || 1,
          type : sub.type || "",
          branches: validBranches
        };
      })
    );

    const filteredSubmenus = validatedSubmenus.filter(Boolean);

    // ✅ New menu gets next available index
    const newMenu = new Menu({
      title,
      icon: menuIconUrl,
      route,
      roleId,
      roleName: role.role_name,
      status,
      type,
      order: menuCount, // 👈 always sequential
      ...(filteredSubmenus.length > 0 && { submenus: filteredSubmenus })
    });

    const savedMenu = await newMenu.save();

    return res.status(201).json({
      success: true,
      statusCode: 201,
      message: 'Menu created successfully',
      data: savedMenu
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      statusCode: 500,
      message: 'Error creating menu',
      error: error.stack
    });
  }
};






const processUploadedFiles = (files) => {
  const fileMap = {};
  files.forEach(file => {
    fileMap[file.fieldname] = fileMap[file.fieldname] || [];
    fileMap[file.fieldname].push(file);
  });
  return fileMap;
};

/**
 * Handles icon upload to storage
 */
const handleIconUpload = async (file) => {
  return file ? await uploadFileToS3(file) : '';
};

/**
 * Processes submenus and branches with hierarchical ordering
 */
const processSubmenus = async (submenus, parentOrder, files) => {
  return Promise.all(
    submenus.map(async (sub, subIndex) => {
      const subOrder = `${parentOrder}.${subIndex + 1}`;

      // Handle submenu icons
      const subIcons = {
        web: await handleIconUpload(files[`subMenuIconsWeb[${subIndex}]`]?.[0]),
        android: await handleIconUpload(files[`subMenuIconsAndroid[${subIndex}]`]?.[0]),
        ios: await handleIconUpload(files[`subMenuIconsIos[${subIndex}]`]?.[0])
      };

      // Process branches
      const branches = await Promise.all(
        (sub.branches || []).map(async (branch, branchIndex) => {
          const branchOrder = `${subOrder}.${branchIndex + 1}`;
          
          // Handle branch icons
          const branchIcons = {
            web: await handleIconUpload(files[`branchIconsWeb[${subIndex}][${branchIndex}]`]?.[0]),
            android: await handleIconUpload(files[`branchIconsAndroid[${subIndex}][${branchIndex}]`]?.[0]),
            ios: await handleIconUpload(files[`branchIconsIos[${subIndex}][${branchIndex}]`]?.[0])
          };

          // Skip empty branches
          if (!branch.title?.trim() && 
              !branchIcons.web && 
              !branchIcons.android && 
              !branchIcons.ios) {
            return null;
          }

          return {
            title: branch.title || '',
            route: branch.route || '',
            icons: branchIcons,
            order: branchOrder,
            status: branch.status || 1
          };
        })
      );

      // Skip empty submenus
      if (!sub.title?.trim() && 
          !subIcons.web && 
          !subIcons.android && 
          !subIcons.ios && 
          branches.filter(Boolean).length === 0) {
        return null;
      }

      return {
        title: sub.title || '',
        route: sub.route || '',
        icons: subIcons,
        order: subOrder,
        status: sub.status || 1,
        branches: branches.filter(Boolean)
      };
    })
  );
};



// Get all Menus
export const getAllMenus = async (req, res) => {
  try {
    // Get all menus (excluding status 3) and sort by order ascending
    const menus = await Menu.find({ status: { $ne: 3 } })
      .sort({ order: 1 }) // Sort main menus by order
      .lean(); // Convert to plain JavaScript objects

    // Process each menu to add counts and sort submenus/branches
    const enhancedMenus = menus.map(menu => {
      // Sort submenus by order
      const sortedSubmenus = menu.submenus
        ? [...menu.submenus].sort((a, b) => a.order - b.order)
            .map(submenu => {
              // Sort branches by order
              const sortedBranches = submenu.branches
                ? [...submenu.branches].sort((a, b) => a.order - b.order)
                : [];
              return {
                ...submenu,
                branches: sortedBranches
              };
            })
        : [];

      const submenuCount = sortedSubmenus.length;
      const branchCount = sortedSubmenus.reduce(
        (total, submenu) => total + (submenu.branches ? submenu.branches.length : 0),
        0
      );

      return {
        ...menu,
        submenus: sortedSubmenus,
        submenuCount,
        branchCount
      };
    });

    res.status(200).json({
      statusCode: 200,
      status: 'success',
      message: 'Menus fetched successfully in order',
      data: enhancedMenus
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to fetch menus',
      error: error.message
    });
  }
};


// Get Menus Based on roles based 
export const getMenusByRole = async (req, res) => {
  try {
    const { roleId } = req.body;

    if (!roleId) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'role Id is required in the request body',
      });
    }

    const role = await Role.findById(roleId);

    if (!role) {
      return res.status(404).json({
        statusCode: 404,
        success: false,
        message: 'Invalid roleName: Role does not exist',
      });
    }
    const menus = await Menu.find({ roleId: role._id, status: 1 }).lean();

    const collectAllMenuIds = (menus) => {
      let ids = [];
      for (const menu of menus) {
        ids.push(menu._id);
        if (menu.submenus && menu.submenus.length) {
          ids = ids.concat(collectAllMenuIds(menu.submenus));
        }
        if (menu.branches && menu.branches.length) {
          ids = ids.concat(collectAllMenuIds(menu.branches));
        }
      }
      return ids;
    };

    const allMenuIds = collectAllMenuIds(menus);

    const functionalitiesList = await UserPermissionFunctionality.find({
      menuId: { $in: allMenuIds },
      status: 1
    }).lean()

    const functionalityMap = {};

    for (const func of functionalitiesList) {
      const menuIdStr = func.menuId.toString();
      if (!functionalityMap[menuIdStr]) {
        functionalityMap[menuIdStr] = [];
      }
      functionalityMap[menuIdStr].push(func.functionalityname);
    }

    const attachFunctionalities = (menus) => {
      return menus.map(menu => {
        const menuIdStr = menu._id.toString();

        const newMenu = {
          ...menu,
          functionalities: functionalityMap[menuIdStr] || []
        };

        if (menu.submenus && menu.submenus.length) {
          newMenu.submenus = attachFunctionalities(menu.submenus);
        }

        if (menu.branches && menu.branches.length) {
          newMenu.branches = attachFunctionalities(menu.branches);
        }

        return newMenu;
      });
    };

    const enrichedMenus = attachFunctionalities(menus);

    return res.status(200).json({
      statusCode: 200,
      success: true,
      message: 'Menus fetched successfully for the given role',
      roleName: role.role_name,
      data: enrichedMenus,
    });

  } catch (error) {

    res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to fetch menus',
      error: error.message,
    });
  }
};

function filterMenusByPermission(menus, allowedMenuIds) {
  return menus
    .filter(menu => allowedMenuIds.includes(menu._id.toString()))
    .map(menu => {
      if (menu.submenus && menu.submenus.length) {
        menu.submenus = filterMenusByPermission(menu.submenus, allowedMenuIds);
      }
      if (menu.branches && menu.branches.length) {
        menu.branches = filterMenusByPermission(menu.branches, allowedMenuIds);
      }
      return menu;
    });
}





// ✅ Attach functionalities
function attachFunctionalities(menuItems, functionalityMap) {
  return menuItems.map(menu => {
    const menuIdStr = menu._id.toString();
    menu.functionalities = functionalityMap[menuIdStr] || [];

    if (menu.submenus && menu.submenus.length) {
      menu.submenus = menu.submenus.map(submenu => {
        const submenuIdStr = submenu._id.toString();
        submenu.functionalities = functionalityMap[submenuIdStr] || [];

        if (submenu.branches && submenu.branches.length) {
          submenu.branches = submenu.branches.map(branch => {
            const branchIdStr = branch._id.toString();
            branch.functionalities = functionalityMap[branchIdStr] || [];
            return branch;
          });
        }

        return submenu;
      });
    }

    return menu;
  });
}


function filterMenusByAllowedIds(menus, allowedIdsSet) {
  return menus.reduce((acc, menu) => {
    const menuIdStr = menu._id.toString();
    let includeMenu = allowedIdsSet.has(menuIdStr);

    if (menu.submenus && menu.submenus.length > 0) {
      const filteredSubmenus = menu.submenus.reduce((subAcc, submenu) => {
        const submenuIdStr = submenu._id.toString();
        let includeSub = allowedIdsSet.has(submenuIdStr);

        if (submenu.branches && submenu.branches.length > 0) {
          const filteredBranches = submenu.branches.filter(branch =>
            allowedIdsSet.has(branch._id.toString())
          );

          if (filteredBranches.length > 0) {
            includeSub = true;
            submenu.branches = filteredBranches;
          }
        }

        if (includeSub) {
          subAcc.push(submenu);
        }

        return subAcc;
      }, []);

      if (filteredSubmenus.length > 0) {
        includeMenu = true;
        menu.submenus = filteredSubmenus;
      }
    }

    if (includeMenu) {
      acc.push(menu);
    }

    return acc;
  }, []);
}

// ✅ Controller
export const getMenusByUser = async (req, res) => {
  const { userId, role_id } = req.body;

  if (!userId) {
    return res.status(400).json({ statusCode: 400, status: 'error', message: 'userId is required' });
  }
  if (!role_id || !mongoose.Types.ObjectId.isValid(role_id)) {
    return res.status(400).json({ statusCode: 400, status: 'error', message: 'Valid roleId is required' });
  }

  const role = await Role.findById(role_id);
  if (!role) {
    return res.status(404).json({ statusCode: 404, status: 'error', message: 'Invalid roleId: Role does not exist' });
  }

  try {
    // Step 1: Get all role menus sorted by order
    const roleMenus = await Menu.find({ roleId: role._id, status: 1 })
      .sort({ order: 1 }) // Sort main menus by order
      .lean();



    const allMenuIds = roleMenus.map(menu => menu._id.toString());

    // Step 2: Get allowed menu IDs for this user
    const allPermissions = await RolesMenuPermission.find({ userId });
    let allowedMenuIds;
    if (allPermissions.length === 0) {
      allowedMenuIds = allMenuIds;
    } else {
      allowedMenuIds = allPermissions
        .filter(p => p.active === true)
        .map(p => p.menuId.toString());
    }

    // Step 3: Fetch full menu tree again (sorted)
    // const fullMenus = await Menu.find({ roleId: role._id, status: 1 })
    //   .sort({ order: 1 }) // Sort main menus by order
    //   .lean();

    // New for mobile team
    const fullMenus = await Menu.find({ roleId: role._id })
      .sort({ order: 1 }) // Sort main menus by order
      .lean();

    // Step 4: Filter menu tree based on allowedMenuIds, keeping parents
    const allowedIdsSet = new Set(allowedMenuIds);
    const filteredMenus = filterMenusByAllowedIds(fullMenus, allowedIdsSet);

    // Step 5: Sort submenus and branches by order
    const sortMenusByOrder = (menus) => {
      return menus
        .map(menu => {
          // Sort submenus
          const sortedSubmenus = menu.submenus
            ? [...menu.submenus].sort((a, b) => (a.order || 0) - (b.order || 0))
                .map(submenu => {
                  // Sort branches
                  const sortedBranches = submenu.branches
                    ? [...submenu.branches].sort((a, b) => (a.order || 0) - (b.order || 0))
                    : [];
                  return {
                    ...submenu,
                    branches: sortedBranches
                  };
                })
            : [];
          return {
            ...menu,
            submenus: sortedSubmenus
          };
        });
    };

    const sortedFilteredMenus = sortMenusByOrder(filteredMenus);

    // Step 6: Get all menu IDs (including submenus/branches) to fetch functionality
    const collectAllIds = (menus) => {
      const ids = [];
      menus.forEach(menu => {
        ids.push(menu._id.toString());
        if (menu.submenus) {
          menu.submenus.forEach(sub => {
            ids.push(sub._id.toString());
            if (sub.branches) {
              sub.branches.forEach(branch => ids.push(branch._id.toString()));
            }
          });
        }
      });
      console.log("menu ids", ids)
      return ids;
    };

    const finalMenuIds = collectAllIds(sortedFilteredMenus);
    const functionalityDocs = await user_functionality_permission_model.find({
      userId,
      menuId: { $in: finalMenuIds.map(id => new mongoose.Types.ObjectId(id)) },
      active: true
    }).populate('functionality_id', 'functionalityname _id status').lean();

    // Step 7: Build functionality map
    const functionalityMap = {};
    for (const func of functionalityDocs) {
      if (!func.functionality_id) continue;
      const menuId = func.menuId.toString();
      const funId = func.functionality_id._id.toString();
      if (!functionalityMap[menuId]) functionalityMap[menuId] = [];
      if (!functionalityMap[menuId].some(f => f.funcId === funId)) {
        functionalityMap[menuId].push({
          funcId: funId,
          name: func.functionality_id.functionalityname,
          menuId: menuId
        });
      }
    }

    // Step 8: Attach functionalities to all menus
    const finalMenus = attachFunctionalities(sortedFilteredMenus, functionalityMap);
    return res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: 'Menus fetched successfully in order',
      roleName: role.role_name,
      data: finalMenus
    });

  } catch (error) {
    console.error("Error in getMenusByUser:", error);
    return res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to fetch menus',
      error: error.message
    });
  }
};

// DOne for Mobile

export const getMenusByUserMobile = async (req, res) => {
  const { userId, roleId } = req.body;

  if (!userId) {
    return res.status(400).json({
      statusCode: 400,
      status: "error",
      message: "userId is required",
    });
  }
  if (!roleId || !mongoose.Types.ObjectId.isValid(roleId)) {
    return res.status(400).json({
      statusCode: 400,
      status: "error",
      message: "Valid roleId is required",
    });
  }

  const role = await Role.findById(roleId);
  if (!role) {
    return res.status(404).json({
      statusCode: 404,
      status: "error",
      message: "Invalid roleId: Role does not exist",
    });
  }

  try {
    // Step 1: Get all role menus (active ones for base list)
    const roleMenus = await Menu.find({ roleId: role._id, status: 1 })
      .sort({ order: 1 })
      .lean();

    const allMenuIds = roleMenus.map((menu) => menu._id.toString());

    // Step 2: Get allowed menu IDs for this user
    const allPermissions = await RolesMenuPermission.find({ userId });
    let allowedMenuIds;
    if (allPermissions.length === 0) {
      allowedMenuIds = allMenuIds;
    } else {
      allowedMenuIds = allPermissions
        .filter((p) => p.active === true)
        .map((p) => p.menuId.toString());
    }

    // Step 3: Fetch full menu tree again (without status filter)
    const fullMenus = await Menu.find({ roleId: role._id })
      .sort({ order: 1 })
      .lean();

    // Step 4: Add menuStatus ("active"/"inactive") recursively
    const allowedIdsSet = new Set(allowedMenuIds);
    const addMenuStatus = (menus, allowedIdsSet) => {
      return menus.map((menu) => {
        const isActive = allowedIdsSet.has(menu._id.toString());

        const submenus = menu.submenus
          ? addMenuStatus(menu.submenus, allowedIdsSet)
          : [];
        const branches = menu.branches
          ? addMenuStatus(menu.branches, allowedIdsSet)
          : [];
        console.log("menu", menu)
        return {
          ...menu,
          isActive: isActive ? true : false,
          submenus,
          branches,
        };
      });
    };

    const menusWithStatus = addMenuStatus(fullMenus, allowedIdsSet);

    // Step 5: Sort submenus and branches by order
    const sortMenusByOrder = (menus) => {
      return menus.map((menu) => {
        const sortedSubmenus = menu.submenus
          ? [...menu.submenus]
              .sort((a, b) => (a.order || 0) - (b.order || 0))
              .map((submenu) => {
                const sortedBranches = submenu.branches
                  ? [...submenu.branches].sort(
                      (a, b) => (a.order || 0) - (b.order || 0)
                    )
                  : [];
                return { ...submenu, branches: sortedBranches };
              })
          : [];
        return { ...menu, submenus: sortedSubmenus };
      });
    };

    const sortedMenus = sortMenusByOrder(menusWithStatus);

    // Step 6: Collect all menu IDs
    const collectAllIds = (menus) => {
      const ids = [];
      menus.forEach((menu) => {
        ids.push(menu._id.toString());
        if (menu.submenus) {
          menu.submenus.forEach((sub) => {
            ids.push(sub._id.toString());
            if (sub.branches) {
              sub.branches.forEach((branch) => ids.push(branch._id.toString()));
            }
          });
        }
      });
      return ids;
    };

    const finalMenuIds = collectAllIds(sortedMenus);

    // Step 7: Get functionality docs
    const functionalityDocs = await user_functionality_permission_model
      .find({
        userId,
        menuId: { $in: finalMenuIds.map((id) => new mongoose.Types.ObjectId(id)) },
        active: true,
      })
      .populate("functionality_id", "functionalityname _id status")
      .lean();

    // Step 8: Build functionality map
    const functionalityMap = {};
    for (const func of functionalityDocs) {
      if (!func.functionality_id) continue;
      const menuId = func.menuId.toString();
      const funId = func.functionality_id._id.toString();
      if (!functionalityMap[menuId]) functionalityMap[menuId] = [];
      if (!functionalityMap[menuId].some((f) => f.funcId === funId)) {
        functionalityMap[menuId].push({
          funcId: funId,
          name: func.functionality_id.functionalityname,
          menuId: menuId,
        });
      }
    }

    // Step 9: Attach functionalities
    const finalMenus = attachFunctionalities(sortedMenus, functionalityMap);

    return res.status(201).json({
      statusCode: 201,
      status: "success",
      message: "Menus fetched successfully in order",
      roleName: role.role_name,
      data: finalMenus,
    });
  } catch (error) {
    console.error("Error in getMenusByUser:", error);
    return res.status(500).json({
      statusCode: 500,
      status: "error",
      message: "Failed to fetch menus",
      error: error.message,
    });
  }
};




export const listFunctionalitiesForMenu = async (req, res) => {
  const { menuId } = req.body

  if(!menuId){
    return res.status(400).json({
      statusCode : 400,
      message : "Menu id is required"
    })
  }

  try {
     const getFunctionalities = await UserPermissionFunctionality.find({
    menuId : menuId,
    status : 1
  })


  if(!getFunctionalities.length){
    return res.status(400).json({
      statusCode : 400,
      message : "No functionalities found for this menu"
    })
  }


  return res.status(201).json({
    statusCode : 201,
    message : "Menu Functionalities fetched successfully",
    data : getFunctionalities
  })

  } catch (error) {
    return res.status(500).json({
      statusCode : 500,
      message : "Something went wrong",
      error : process.env.NODE_ENV === "development" ? error.message : null
    })
  }

 }

// Edit the menubar
export const editMenu = async (req, res) => {
  try {
    const { menuId } = req.body;

    if (!menuId) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'menuId is required in the request body',
      });
    }

    const parsedBody = qs.parse(req.body);
    const { title, route = '', roleId, status = 1 } = parsedBody;
    
    // Parse submenus with proper array fallback
    let submenus = [];
    try {
      submenus = Array.isArray(parsedBody.submenus) 
        ? parsedBody.submenus 
        : JSON.parse(parsedBody.submenus || '[]');
    } catch (e) {
      submenus = [];
    }

    // Verify role exists if provided
    if (roleId) {
      const roleExists = await Role.findById(roleId);
      if (!roleExists) {
        return res.status(400).json({
          success: false,
          statusCode: 400,
          message: 'Invalid roleId: Role does not exist',
        });
      }
    }

    // Process uploaded files
    const files = {};
    (req.files || []).forEach(file => {
      files[file.fieldname] = files[file.fieldname] || [];
      files[file.fieldname].push(file);
    });

    // Handle multi-platform icons for main menu
    const menuIcons = {
      web: files['menuIconWeb']?.[0] ? await uploadFileToS3(files['menuIconWeb'][0]) : undefined,
      android: files['menuIconAndroid']?.[0] ? await uploadFileToS3(files['menuIconAndroid'][0]) : undefined,
      ios: files['menuIconIos']?.[0] ? await uploadFileToS3(files['menuIconIos'][0]) : undefined
    };

    // Process submenus and branches with hierarchical ordering
    const updatedSubmenus = await Promise.all(
      submenus.map(async (sub, subIndex) => {
        // Handle submenu icons
        const subIcons = {
          web: files[`subMenuIconsWeb[${subIndex}]`]?.[0] 
            ? await uploadFileToS3(files[`subMenuIconsWeb[${subIndex}]`][0]) 
            : sub.icons?.web || '',
          android: files[`subMenuIconsAndroid[${subIndex}]`]?.[0] 
            ? await uploadFileToS3(files[`subMenuIconsAndroid[${subIndex}]`][0]) 
            : sub.icons?.android || '',
          ios: files[`subMenuIconsIos[${subIndex}]`]?.[0] 
            ? await uploadFileToS3(files[`subMenuIconsIos[${subIndex}]`][0]) 
            : sub.icons?.ios || ''
        };

        // Process branches
        let branches = [];
        try {
          branches = Array.isArray(sub.branches)
            ? sub.branches
            : JSON.parse(sub.branches || '[]');
        } catch (e) {
          branches = [];
        }

        const updatedBranches = await Promise.all(
          branches.map(async (branch, branchIndex) => {
            // Handle branch icons
            const branchIcons = {
              web: files[`branchIconsWeb[${subIndex}][${branchIndex}]`]?.[0] 
                ? await uploadFileToS3(files[`branchIconsWeb[${subIndex}][${branchIndex}]`][0]) 
                : branch.icons?.web || '',
              android: files[`branchIconsAndroid[${subIndex}][${branchIndex}]`]?.[0] 
                ? await uploadFileToS3(files[`branchIconsAndroid[${subIndex}][${branchIndex}]`][0]) 
                : branch.icons?.android || '',
              ios: files[`branchIconsIos[${subIndex}][${branchIndex}]`]?.[0] 
                ? await uploadFileToS3(files[`branchIconsIos[${subIndex}][${branchIndex}]`][0]) 
                : branch.icons?.ios || ''
            };

            return {
              title: branch.title || '',
              route: branch.route || '',
              icons: branchIcons,
              order: branch.order || 0,
              status: branch.status || 1
            };
          })
        );

        return {
          title: sub.title || '',
          route: sub.route || '',
          icons: subIcons,
          order: sub.order || 0,
          status: sub.status || 1,
          branches: updatedBranches
        };
      })
    );

    // Build update object (only updates provided fields)
    const updateData = {
      ...(title && { title }),
      ...(route !== undefined && { route }),
      ...(status && { status }),
      ...(Object.keys(menuIcons).some(key => menuIcons[key] !== undefined) && { icons: menuIcons }),
      ...(roleId && { 
        roleId,
        roleName: (await Role.findById(roleId))?.role_name 
      }),
      ...(submenus.length > 0 && { submenus: updatedSubmenus })
    };

    const updatedMenu = await Menu.findByIdAndUpdate(
      menuId,
      updateData,
      { new: true, runValidators: true }
    );

    if (!updatedMenu) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        message: 'Menu not found',
      });
    }

    return res.status(201).json({ 
      statusCode: 201,
      status: 'success',
      message: 'Menu updated successfully',
      data: updatedMenu,
    });

  } catch (error) {
    console.error('Edit Menu Error:', error);
    return res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: 'Failed to update menu',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
    });
  }
};
// Delete Menu by updating status to 3
export const softDeleteMenu = async (req, res) => {
  try {
    const { menuId, action, status: currentStatus } = req.body;


    if (!menuId || !action) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'menuId and action are required in the request body',
      });
    }
    if (!['delete', 'edit'].includes(action)) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: 'Invalid action. Must be "delete" or "edit"',
      });
    }

    let newStatus;


    if (action === 'delete') {
      newStatus = 3;
    } else if (action === 'edit') {

      newStatus = currentStatus === 1 ? 2 : 1;
    }

    const updatedMenu = await Menu.findByIdAndUpdate(
      menuId,
      { status: newStatus },
      { new: true }
    );

    if (!updatedMenu) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        message: 'Menu not found',
      });
    }

    const statusMessage = action === 'delete' ? 'deleted' : 'status updated';

    return res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: `Menu successfully ${statusMessage} (new status: ${newStatus})`,
      data: updatedMenu,
    });

  } catch (error) {
    return res.status(501).json({
      statusCode: 501,
      status: 'error',
      message: 'Failed to update menu status',
      error: error.message,
    });
  }
};


export const getRolesList = async (req, res) => {
  try {
    const roles = await rolesModel.find({ status: { $ne: 3 } }).select('role_name _id').lean();
    if(!roles || roles.length === 0) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        message: 'No roles found',
      });
    }
    return res.status(201).json({
      statusCode: 201,
      status: 'success',
      message: "Roles fetched successfully",
      data: roles,
    });
  } catch (error) {
    return res.status(500).json({
        statusCode: 500,
        status: 'error',
        message: error.message || 'Internal Server Error',
      });
  }
}


export const getUsersByRole = async (req, res) => {
  const { roleId, searchQuery } = req.body;
  if (!roleId || !mongoose.Types.ObjectId.isValid(roleId)) {
    return res.status(400).json({ statusCode: 400, status: 'error', message: 'roleId is required and valid one' });
  }

  const role = await rolesModel.findById(roleId)

  if (!role) {
    return res.status(404).json({ statusCode: 404, status: 'error', message: 'Invalid roleId: Role does not exist' });
  }

  // if(role.role_name === 'Super Admin') {
  //   return res.status(400).json({ statusCode: 400, status: 'error', message: 'Super Admin role cannot be assigned' });
  // }

  const roleModelMap = {
  Admin: Admin,
  Student: studentModel,
  Teacher: TeacherRegister,
  Parent: parentModel,
  SuperAdmin: SuperAdmin,
  AcademicCoordinator : CoordinatorModel
};

const roleFieldMap = {
  Admin: { nameField: 'adminname', emailField: 'email' },
  Student: { nameField: 'student_name', emailField: 'student_email' },
  Teacher: { nameField: 'teacher_name', emailField: 'email' },
  AcademicCoordinator : { nameField : "teacher_name", emailField : "teacher_email"},
  Parent: { nameField: 'name', emailField: 'email' },
  SuperAdmin : { nameField: 'superadminname', emailField: 'email' }
};
  

  try {
    const normalizedRole = role.role_name.replace(/\s/g, '')
   const model = roleModelMap[normalizedRole];
    const fields = roleFieldMap[normalizedRole];

    if (!model || !fields) {
      return res.status(400).json({
        statusCode: 400,
        status: 'error',
        message: `Unsupported role: ${normalizedRole}`,
      });
    }

    // const query = { status: { $ne: 3 }, role_id: roleId }; first add status in all schema


     const query = {};
    if (searchQuery) {
      query.$or = [
        { [fields.nameField]: { $regex: searchQuery, $options: 'i' } },
        { [fields.emailField]: { $regex: searchQuery, $options: 'i' } },
      ];
    }


    const [users, totalCount] = await Promise.all([
      model.find(query).lean(),
      model.countDocuments(query),
    ]);

    const usersCount = totalCount - users.length;


    return res.status(200).json({
      statusCode: 201,
      status: 'success',
      data: users,
      remainingCount : usersCount
    });

  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      status: 'error',
      message: error.message || 'Internal Server Error',
    });
  }

}