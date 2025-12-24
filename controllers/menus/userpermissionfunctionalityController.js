import userPermissionfunctionalitySchema from "../../models/menus_models/menuFunctionalities.js";

// CREATE
export const createMenuFunctionality = async (req, res) => {
  try { 
    const { functionalityname, isActive } = req.body;

    const newFunction = new userPermissionfunctionalitySchema({
      functionalityname,
      isActive, 
    });

    const saved = await newFunction.save();

    if(saved){

      res.status(201).json({statusCode:201, message: 'Functionality created', data: saved });

    }else{

       res.status(201).json({statusCode:400, message: 'Error In Functionality create' });

    }
  } catch (error) {
    res.status(500).json({statusCode:500, error: error.message });
  }
};

// READ ALL
export const getAllFunctionalities = async (req, res) => {
  try {
    const data = await userPermissionfunctionalitySchema.find();

    if(data.length > 0){

      res.status(200).json({statusCode:201,message:"Datas retrieved successfully",data});
    }else{
      
       res.status(200).json({statusCode:400,message:"No data Found",data});
    }
   
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// UPDATE
export const updateFunctionality = async (req, res) => {
  try {
    const { id, functionalityname, isActive } = req.body;

    const updated = await userPermissionfunctionalitySchema.findByIdAndUpdate(
      id,
      { functionalityname, isActive },
      { new: true }
    );

    if (updated) {
      return res.status(200).json({
        statusCode: 201,
        message: 'Updated Successfully',
        data: updated
      });
    } else {
      return res.status(404).json({
        statusCode: 404,
        message: 'Functionality not found'
      });
    }

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};


// DELETE
export const deleteFunctionality = async (req, res) => {
  try {
    const { id } = req.body;

    const deleted = await userPermissionfunctionalitySchema.findByIdAndDelete(id);

    if (deleted) {
      return res.status(200).json({
        statusCode: 201,
        message: 'Removed Successfully',
        data: deleted
      });
    } else {
      return res.status(404).json({
        statusCode: 404,
        message: 'Functionality not found'
      });
    }

  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      error: error.message
    });
  }
};



// ParticularRole-Role_id-Menu
