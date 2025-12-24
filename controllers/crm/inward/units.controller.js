import Unit from "../../../models/crm_models/inward/units/units.model.js";
import moment from 'moment';
import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";
import { send_investors_Email } from "../../../utils/send_investors_Email.js";

import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import path from "path";
import { log } from "console";


const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});


// POST METHOD FOR CREATING INVERSTOR UNITS

export const createUnits = async (req, res) => {
  try {
    const {
      name, email, phone_number, date, reference, units, amount,
      country_id, country_name, state_id, state_name,
      city_id, city_name, address, pincode,locality,locality_name
    } = req.body;

    // === Required Field Checks ===
    if (!name) return res.status(400).json({ message: "Name is required" });
    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!phone_number) return res.status(400).json({ message: "Phone number is required" });
    if (!date) return res.status(400).json({ message: "Date is required" });
    if (!reference) return res.status(400).json({ message: "Reference is required" });
    if (units === undefined) return res.status(400).json({ message: "Units is required" });
    if (amount === undefined) return res.status(400).json({ message: "Amount is required" });
    if (!country_id) return res.status(400).json({ message: "Country ID is required" });
    if (!country_name) return res.status(400).json({ message: "Country name is required" });
    if (!state_id) return res.status(400).json({ message: "State ID is required" });
    if (!state_name) return res.status(400).json({ message: "State name is required" });
    if (!city_id) return res.status(400).json({ message: "City ID is required" });
    if (!city_name) return res.status(400).json({ message: "City name is required" });
    if (!address) return res.status(400).json({ message: "Address is required" });
    if (!pincode) return res.status(400).json({ message: "Pincode is required" });
    if (!locality) return res.status(400).json({ message: "Locality is required" });
    if (!locality_name) return res.status(400).json({ message: "Locality name is required" });

    // === Format Validations ===
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    if (!/^\d{10}$/.test(phone_number)) {
      return res.status(400).json({ message: "Phone number must be 10 digits" });
    }

    const parsedDate = new Date(date);
    if (isNaN(parsedDate)) {
      return res.status(400).json({ message: "Invalid date format" });
    }

    if (isNaN(units) || Number(units) <= 0) {
      return res.status(400).json({ message: "Units must be a number greater than 0" });
    }

    if (isNaN(amount) || Number(amount) < 0) {
      return res.status(400).json({ message: "Amount must be a non-negative number" });
    }

    if (!/^\d{5,6}$/.test(pincode)) {
      return res.status(400).json({ message: "Pincode must be 5 or 6 digits" });
    }

    // === Save Unit ===
    const newUnit = new Unit({
      name,
      email,
      phone_number,
      date,
      reference,
      units,
      amount,
      country_id,
      country_name,
      state_id,
      state_name,
      city_id,
      city_name,
      address,
      pincode,
      locality,
      locality_name,
    });

    const savedUnit = await newUnit.save();
    if (!savedUnit) return res.status(400).json({ message: "Error creating Unit" });

     await send_investors_Email({
            to: `${email}`,
            subject: `Hello Investor Your Unit Registration Mail`,
            html: `
              <p>Dear ${name},</p>
              <p>Your Inward Unit Registration is Successful!.</p>
              <p>Regards,<br>
              Skillorea</p>
            `,
     });
    return res.status(201).json({
      message: "Unit created successfully.",
      statusCode: 201,
      unit_data: savedUnit
    });

  } catch (error) {
    console.error("Error in Unit creation:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};


// VIEW ALL UNITS
export const getAllunitlist = async (req, res) => {
  try {
      const page = req.body.page || req.query.page || 1;
      const limit = req.body.limit || req.query.limit || 10;
      const search = req.body.search || req.query.search || '';
      const start_date = req.body.start_date || req.query.start_date || null;
      const end_date = req.body.end_date || req.query.end_date || null;

      const pageInt = parseInt(page, 10);
      const limitInt = parseInt(limit, 10);
      const validPageInt = isNaN(pageInt) ? 1 : pageInt;
      const validLimitInt = isNaN(limitInt) || limitInt <= 0 ? 10 : limitInt;
      const skip = (validPageInt - 1) * validLimitInt;

      // Construct search filter
      const searchQuery = {
          unit_status: { $ne: 3 } // Exclude deleted units
      };

      // Add search conditions if search parameter is provided
      if (search) {
          searchQuery.$or = [
              { name: { $regex: search, $options: 'i' } },
              { email: { $regex: search, $options: 'i' } },
              { phone_number: { $regex: search, $options: 'i' } },
              { reference: { $regex: search, $options: 'i' } },
              // Don't use regex for numeric fields
              // Try to convert search to number for amount field
              ...(isNaN(Number(search)) ? [] : [{ amount: Number(search) }])
          ];
      }

      // Add date range filtering if both start_date and end_date are provided
      if (start_date && end_date) {
          const startDate = new Date(start_date);
          startDate.setHours(0, 0, 0, 0);
          
          const endDate = new Date(end_date);
          endDate.setHours(23, 59, 59, 999);
          
          // Add date range to query
          searchQuery.date = { 
              $gte: startDate,
              $lte: endDate
          };
      }

      const units = await Unit.find(searchQuery)
          .skip(skip)
          .limit(validLimitInt)
          .sort({ createdAt: -1 });

      const totalCount = await Unit.countDocuments(searchQuery);

      if (units.length > 0) {
          return res.status(200).json({
              statusCode: 201,
              success: true,
              total_count: units.length,
              totalCount,
              totalPages: Math.ceil(totalCount / validLimitInt),
              currentPage: validPageInt,
              data: units,
              pagination: {
                  nextPage: validPageInt < Math.ceil(totalCount / validLimitInt) ? validPageInt + 1 : null,
                  prevPage: validPageInt > 1 ? validPageInt - 1 : null,
                  hasNextPage: validPageInt < Math.ceil(totalCount / validLimitInt),
                  hasPrevPage: validPageInt > 1
              },
              dateFilter: start_date && end_date ? {
                  startDate: new Date(start_date).toISOString(),
                  endDate: new Date(end_date).toISOString()
              } : null
          });
      } else {
          return res.status(404).json({
              statusCode: 404,
              error: "No Investor Unit data found"
          });
      }

  } catch (error) {
      console.error("Error in getAllunitlist:", error);
      return res.status(500).json({
          statusCode: 500,
          error: "Failed to fetch",
          details: error.message
      });
  }
};

export const updateUnits = async (req, res) => {
  try {
    const { id } = req.body;
    
    if (!id) return res.status(400).json({ statusCode:401, message: "Unit ID is required" });

    const {
      name, email, phone_number, date, reference, units, amount,
      country_id, country_name, state_id, state_name,
      city_id, city_name, address, pincode, locality, locality_name
    } = req.body;

    // Check if unit exists
    const existingUnit = await Unit.findById(id);
    if (!existingUnit) {
      return res.status(404).json({  statusCode:401, message: "Unit not found" });
    }

    // Build update object with only provided fields
    const updateData = {};
    
    // Only validate and update fields that are provided
    if (name !== undefined) updateData.name = name;
    if (email !== undefined) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ statusCode:401, message: "Invalid email format" });
      }
      updateData.email = email;
    }
    if (phone_number !== undefined) {
      if (!/^\d{10}$/.test(phone_number)) {
        return res.status(400).json({ statusCode:401, message: "Phone number must be 10 digits" });
      }
      updateData.phone_number = phone_number;
    }
    if (date !== undefined) {
      const parsedDate = new Date(date);
      if (isNaN(parsedDate)) {
        return res.status(400).json({ statusCode:401, message: "Invalid date format" });
      }
      updateData.date = date;
    }
    if (reference !== undefined) updateData.reference = reference;
    if (units !== undefined) {
      if (isNaN(units) || Number(units) <= 0) {
        return res.status(400).json({ statusCode:401, message: "Units must be a number greater than 0" });
      }
      updateData.units = units;
    }
    if (amount !== undefined) {
      if (isNaN(amount) || Number(amount) < 0) {
        return res.status(400).json({ statusCode:401, message: "Amount must be a non-negative number" });
      }
      updateData.amount = amount;
    }
    if (country_id !== undefined) updateData.country_id = country_id;
    if (country_name !== undefined) updateData.country_name = country_name;
    if (state_id !== undefined) updateData.state_id = state_id;
    if (state_name !== undefined) updateData.state_name = state_name;
    if (city_id !== undefined) updateData.city_id = city_id;
    if (city_name !== undefined) updateData.city_name = city_name;
    if (address !== undefined) updateData.address = address;
    if (pincode !== undefined) {
      if (!/^\d{5,6}$/.test(pincode)) {
        return res.status(400).json({statusCode:401,  message: "Pincode must be 5 or 6 digits" });
      }
      updateData.pincode = pincode;
    }
    if (locality !== undefined) updateData.locality = locality;
    if (locality_name !== undefined) updateData.locality_name = locality_name;

    // Update the unit with provided fields
    const updatedUnit = await Unit.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    if (!updatedUnit) {
      return res.status(400).json({ statusCode:401, message: "Error updating Unit" });
    }

    // Send confirmation email if email is updated
    if (email !== undefined && email !== existingUnit.email) {
      await send_investors_Email({
        to: `${email}`,
        subject: `Unit Information Update Notification`,
        html: `
          <p>Dear ${updateData.name || existingUnit.name},</p>
          <p>Your Unit information has been successfully updated.</p>
          <p>Regards,<br>
          Skillorea</p>
        `,
      });
    }

    return res.status(200).json({
      statusCode:201,
      message: "Unit updated successfully",
      unit_data: updatedUnit
    });

  } catch (error) {
    console.error("Error in Unit update:", error);
    return res.status(500).json({ statusCode:401, message: "Internal server error" });
  }
};



// DELETE METHOD FOR UNIT
export const deleteUnits = async (req, res) => {
  const { investor_unit_id } = req.body;

  // === Check for missing ID ===
  if (!investor_unit_id) {
    return res.status(400).json({
      statusCode: 400,
      message: "Investor Unit ID is required",
    });
  }

  try {
    const unit = await Unit.findById(investor_unit_id);

    if (!unit) {
      return res.status(404).json({
        statusCode: 401,
        message: "Unit not found!",
      });
    }

    if (unit.unit_status === 3) {
      return res.status(200).json({
        statusCode: 201,
        message: "Unit is already deleted!",
        data: unit,
      });
    }

    const updatedUnit = await Unit.findByIdAndUpdate(
      investor_unit_id,
      { unit_status: 3 },
      { new: true }
    );

    return res.status(200).json({
      statusCode: 201,
      statusCode: 201,
      message: "Unit deleted successfully!",
      data: updatedUnit,
    });
  } catch (error) {
    return res.status(500).json({
      statusCode: 500,
      error: "Failed to update unit status",
      details: error.message,
    });
  }
};


