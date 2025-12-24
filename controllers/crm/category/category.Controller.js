import moment from 'moment';
import mongoose from 'mongoose';
import expense_category from '../../../models/crm_models/category/category.model.js';


// Create a new category
export const createCategory_old = async (req, res) => {
  try {
    const { name } = req.body;
    
    // Check if category already exists
    const existingCategory = await expense_category.findOne({ name });
    if (existingCategory) {
      return res.status(400).json({ 
        statusCode:401,
        success: false, 
        message: 'Category with this name already exists' 
      });
    }     
    
    // Create a new instance of the category model
    const newCategory = new expense_category({ name });
    
    // Save the new category
    await newCategory.save();
    
    res.status(201).json({
      statusCode: 201,
      message: 'Category created successfully',
      success: true,
      data: newCategory
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};


export const createCategory = async (req, res) => {
  try {
    const { name } = req.body;
    
    // Check if asset with the same name exists (case insensitive)
    const existingAsset = await expense_category.findOne({
      name: { $regex: new RegExp(`^${name}$`, 'i') }
    });
    
    if (existingAsset) {
      return res.status(400).json({
        statusCode: 401,
        success: false,
        message: 'Category name already exists (case insensitive matching)'
      });
    }
    
    // Create a new instance of the asset model
    const newCategory = new expense_category({ name });
    
    // Save the new asset
    await newCategory.save();
    
    res.status(201).json({
      statusCode: 201,
      message: 'Category created successfully',
      success: true,
      data: newCategory
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Get all categories
export const expense_category_list = async (req, res) => {
  try {
    // Extract parameters from req.body instead of req.query
    const { 
      page = 1, 
      limit = 10, 
      search = "", 
      sortBy = "createdAt", 
      sortOrder = "desc" 
    } = req.body;
    
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const searchQuery = search 
      ? { name: { $regex: search, $options: 'i' } } 
      : {};

    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const totalCount = await expense_category.countDocuments(searchQuery);
    const categories = await expense_category
      .find(searchQuery)
      .sort(sort)
      .skip(skip)
      .limit(limitNum);

    const totalPages = Math.ceil(totalCount / limitNum);
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    res.status(200).json({
      statusCode: 201,
      success: true,
      message: 'Categories retrieved successfully',
      data: categories,
      pagination: {
        totalItems: totalCount,
        total: categories.length,
        totalPages,
        currentPage: pageNum,
        itemsPerPage: limitNum,
        hasNextPage,
        hasPrevPage
      }
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 401,
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};


// Get category by ID
export const getCategoryById = async (req, res) => {
  try {
    const category = await expense_category.findById(req.params.id);
    
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: category
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Update category
export const updateCategory = async (req, res) => {
  try {
    const { name, status } = req.body;
    
    // Check if new name already exists (if name is being updated)
    if (name) {
      const existingCategory = await expense_category.findOne({ 
        name, 
        _id: { $ne: req.params.id } 
      });
      
      if (existingCategory) {
        return res.status(400).json({
          statusCode:401,
          success: false,
          message: 'Category with this name already exists'
        });
      }
    }
    
    const updatedCategory = await expense_category.findByIdAndUpdate(
      req.params.id,
      { name, status },
      { new: true, runValidators: true }
    );
    
    if (!updatedCategory) {
      return res.status(404).json({
        statusCode:401,
        success: false,
        message: 'Category not found'
      });
    }
    
    res.status(200).json({
      statusCode:201,
      success: true,
      data: updatedCategory
    });
  } catch (error) {
    res.status(500).json({
      statusCode:500,
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Delete category
export const deleteCategory = async (req, res) => {
  try {
    const category = await expense_category.findByIdAndDelete(req.params.id);
    
    if (!category) {
      return res.status(404).json({
        success: false,
        statusCode:401,
        message: 'Category not found'
      });
    }
    
    res.status(200).json({
      statusCode:201,
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      statusCode:500,
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};

// Soft delete - Change status to 'deleted'
export const softDeleteCategory = async (req, res) => {
  try {
    const category = await expense_category.findByIdAndUpdate(
      req.params.id,
      { status: 3 }, // Using 3 for 'Deleted' status as defined in your schema
      { new: true }
    );
    
    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Category marked as deleted',
      data: category
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Server Error',
      error: error.message
    });
  }
};