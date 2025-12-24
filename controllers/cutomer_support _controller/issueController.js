import { StudentCustomerIssuse } from '../../models/customer_support_model/issuesModel.js';

// Create a new issue
export const createIssue = async (req, res) => {
  try {
    const { issue, status } = req.body;

    const newIssue = new StudentCustomerIssuse({
      issue,
      ...(status && { status }) // only include status if it's provided
    });

    await newIssue.save();

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      msg: 'Issue created successfully',
      data: newIssue
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      msg: 'Failed to create issue',
      error: error.message
    });
  }
};

// Get all issues
export const getIssues = async (req, res) => {
  try {
    const { status, issue } = req.body;

    const query = {};
    if (status) query.status = status;
    if (issue) query.issue = { $regex: issue, $options: 'i' };

    const issues = await StudentCustomerIssuse.find(query);

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      msg: 'Issues fetched successfully',
      data: issues
    });
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      status: 'error',
      msg: 'Failed to fetch issues',
      error: error.message
    });
  }
};

// Edit the issues
export const editIssue = async (req, res) => {
  try {
    const { _id, issue, status } = req.body;

    const updatedIssue = await StudentCustomerIssuse.findByIdAndUpdate(
      _id,
      { issue, status },
      { new: true }
    );

    if (!updatedIssue) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        msg: 'Issue not found'
      });
    }

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      msg: 'Issue updated successfully',
      data: updatedIssue
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      msg: 'Failed to update issue',
      error: error.message
    });
  }
};

// Soft delete an issue (change status to '3')
export const deleteIssue = async (req, res) => {
  try {
    const { _id } = req.body;

    const updatedIssue = await StudentCustomerIssuse.findByIdAndUpdate(
      _id,
      { status: '3' },
      { new: true }
    );

    if (!updatedIssue) {
      return res.status(404).json({
        statusCode: 404,
        status: 'error',
        msg: 'Issue not found'
      });
    }

    res.status(201).json({
      statusCode: 201,
      status: 'success',
      msg: 'Issue marked as deleted successfully',
      data: updatedIssue
    });
  } catch (error) {
    res.status(400).json({
      statusCode: 400,
      status: 'error',
      msg: 'Failed to mark issue as deleted',
      error: error.message
    });
  }
};
