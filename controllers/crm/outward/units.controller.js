import outwardModel from '../../../models/crm_models/outward/units/outward.model.js';
import { send_outward_Email } from '../../../utils/send_outward_Email.js';


export const create_outward = async (req, res) => {
    try {
        const { name, email, phone_number, date, amount, category_id, category_name, description, remarks,other_category_name } = req.body;

        // Individual field validation with specific error messages  purpose_of_sell
        if (!name) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Name is required'
            });
        }

        if (!email) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Email is required'
            });
        }

        // Validate email format
        const emailRegex = /^\S+@\S+\.\S+$/;
        if (!emailRegex.test(email)) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Invalid email format'
            });
        }

        if (!phone_number) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Phone number is required'
            });
        }

        if (!date) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Date is required'
            });
        }

        // Validate date format
        const dateObj = new Date(date);
        if (isNaN(dateObj.getTime())) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Invalid date format'
            });
        }

        // if (!purpose_of_sell) {
        //     return res.status(401).json({
        //         statusCode: 401,
        //         success: false,
        //         message: 'Purpose of sell is required'
        //     });
        // }

        if (amount === undefined) {
            return res.status(401).json({
                success: false,
                message: 'Amount is required'
            });
        }

        // Validate amount is numeric and positive
        if (isNaN(amount)) {
            return res.status(401).json({
                success: false,
                message: 'Amount must be a number'
            });
        }

        if (parseFloat(amount) < 0) {
            return res.status(401).json({
                success: false,
                message: 'Amount cannot be negative'
            });
        }

        // Create and save the new outward record
        const newOutward = new outwardModel(req.body);
        const savedOutward = await newOutward.save();

         await send_outward_Email({
                    to: `${email}`,
                    subject: `Hello Your Outward Registration Mail`,
                    html: `
                      <p>Dear ${name},</p>
                      <p>Your Inward Unit Registration is Successful!.</p>
                      <p>Regards,<br>
                      Skillorea</p>
                    `,
             });

        return res.status(201).json({
            statusCode: 201,
            success: true,
            message: 'Outward record created successfully',
            data: savedOutward
        });
    } catch (error) {
        return res.status(401).json({
            statusCode: 401,
            success: false,
            message: error.message
        });
    }
};

export const getAllOutwards = async (req, res) => {
    try {
        // Extract parameters from request body or query params with defaults
        // This allows the function to work with both POST body and query parameters
        const page = req.body.page || req.query.page || 1;
        const limit = req.body.limit || req.query.limit || 10;
        const search = req.body.search || req.query.search || '';

        // Parse page and limit as integers
        const pageInt = parseInt(page, 10);
        const limitInt = parseInt(limit, 10);

        

        // Calculate skip (offset) for pagination
        // Ensure valid pagination values (handle NaN cases)
        const validPageInt = isNaN(pageInt) ? 10 : pageInt;
        const validLimitInt = isNaN(limitInt) || limitInt <= 0 ? 10 : limitInt;
        const skip = (validPageInt - 1) * validLimitInt;

        // Build search query with outward_status filter (include only 1 and 2, exclude 3)
        const searchQuery = {
            outward_status: { $in: [1, 2] }, // Only include outward_status 1 and 2
            ...(search ? {
                $or: [
                    { name: { $regex: search, $options: 'i' } },
                    { email: { $regex: search, $options: 'i' } },
                    { phone_number: { $regex: search, $options: 'i' } },
                    { purpose_of_sell: { $regex: search, $options: 'i' } }
                ]
            } : {})
        };

        // Execute queries
        const outwards = await outwardModel
            .find(searchQuery)
            .skip(skip)
            .limit(validLimitInt)
            .sort({ createdAt: -1 }); // Sort by creation date, newest first

        // Get total count for pagination info
        const totalCount = await outwardModel.countDocuments(searchQuery);

        return res.status(200).json({
            statusCode: 201,
            success: true,
            count: outwards.length,
            totalCount,
            totalPages: Math.ceil(totalCount / validLimitInt),
            currentPage: validPageInt,
            data: outwards,
            pagination: {
                nextPage: validPageInt < Math.ceil(totalCount / validLimitInt) ? validPageInt + 1 : null,
                prevPage: validPageInt > 1 ? validPageInt - 1 : null,
                hasNextPage: validPageInt < Math.ceil(totalCount / validLimitInt),
                hasPrevPage: validPageInt > 1
            }
        });
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            success: false,
            message: error.message
        });
    }
};

// Update an outward record
export const update_outward = async (req, res) => {
    try {
        const { id } = req.body;
        
        if (!id) {
            return res.status(401).json({
                statusCode: 401,
                success: false,
                message: 'Outward ID is required'
            });
        }

        // Find the existing outward record
        const existingOutward = await outwardModel.findById(id);
        if (!existingOutward) {
            return res.status(404).json({
                statusCode: 401,
                success: false,
                message: 'Outward record not found'
            });
        }

        const { name, email, phone_number, date, amount, category_id, category_name, description, remarks, other_category_name } = req.body;
        
        // Build update object with only provided fields
        const updateData = {};

        // Validate each provided field
        if (name !== undefined) {
            updateData.name = name;
        }

        if (email !== undefined) {
            // Validate email format
            const emailRegex = /^\S+@\S+\.\S+$/;
            if (!emailRegex.test(email)) {
                return res.status(401).json({
                    statusCode: 401,
                    success: false,
                    message: 'Invalid email format'
                });
            }
            updateData.email = email;
        }

        if (phone_number !== undefined) {
            updateData.phone_number = phone_number;
        }

        if (date !== undefined) {
            // Validate date format
            const dateObj = new Date(date);
            if (isNaN(dateObj.getTime())) {
                return res.status(401).json({
                    statusCode: 401,
                    success: false,
                    message: 'Invalid date format'
                });
            }
            updateData.date = date;
        }

        if (amount !== undefined) {
            // Validate amount is numeric and positive
            if (isNaN(amount)) {
                return res.status(401).json({
                    statusCode: 401,
                    success: false,
                    message: 'Amount must be a number'
                });
            }

            if (parseFloat(amount) < 0) {
                return res.status(401).json({
                    statusCode: 401,
                    success: false,
                    message: 'Amount cannot be negative'
                });
            }
            updateData.amount = amount;
        }

        // Add other fields to update object if provided
        if (category_id !== undefined) updateData.category_id = category_id;
        if (category_name !== undefined) updateData.category_name = category_name;
        if (description !== undefined) updateData.description = description;
        if (remarks !== undefined) updateData.remarks = remarks;
        if (other_category_name !== undefined) updateData.other_category_name = other_category_name;

        // Update the outward record
        const updatedOutward = await outwardModel.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updatedOutward) {
            return res.status(400).json({
                statusCode: 401,
                success: false,
                message: 'Error updating outward record'
            });
        }

        // Send confirmation email if email was updated
        if (email !== undefined && email !== existingOutward.email) {
            await send_outward_Email({
                to: `${email}`,
                subject: `Outward Record Update Notification`,
                html: `
                  <p>Dear ${updateData.name || existingOutward.name},</p>
                  <p>Your outward record has been successfully updated.</p>
                  <p>Regards,<br>
                  Skillorea</p>
                `,
            });
        }

        return res.status(200).json({
            statusCode: 201,
            success: true,
            message: 'Outward record updated successfully',
            data: updatedOutward
        });
    } catch (error) {
        return res.status(500).json({
            statusCode: 500,
            success: false,
            message: error.message
        });
    }
};

// Soft delete an outward by setting outward_status to 3
export const deleteOutward = async (req, res) => {
    try {
        const { id } = req.body;

        if (!id) {
            return res.status(404).json({
                success: false,
                statusCode: 401,
                message: 'delete id is required.'
            });
        }

        // Find and update the outward status to 3 (deleted)
        const outward = await outwardModel.findByIdAndUpdate(
            id,
            { outward_status: 3 },
            { new: true }
        );

        if (!outward) {
            return res.status(404).json({
                success: false,
                statusCode: 401,
                message: 'Outward not found'
            });
        }
        

        return res.status(200).json({
            success: true,
            statusCode: 201,
            message: 'Outward successfully deleted',
            data: outward
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};



