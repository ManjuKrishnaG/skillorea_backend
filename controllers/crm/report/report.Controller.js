import Unit from "../../../models/crm_models/inward/units/units.model.js";
import outwardModel from '../../../models/crm_models/outward/units/outward.model.js';

// export const get_inward_outward_report_list_old= async (req, res) => {
//   try {
//     // Extract query parameters with proper names
//     const { 
//       page = 1,          // Default to page 1 if not provided
//       limit = 10,        // Default to 10 items per page if not provided
//       search = "",       // Extract search term directly here
//     } = req.body;
    
//     // Calculate pagination values - ensure minimum page is 1
//     const currentPage = Math.max(1, parseInt(page));
//     const limitNum = parseInt(limit);
//     const skip = (currentPage - 1) * limitNum;
    
//     // Process the search term to determine if it's a transaction type filter
//     // Convert to lowercase for case-insensitive comparison
//     const searchLower = search.toLowerCase();
    
//     // Check if search term is specifically looking for a transaction type
//     let filterByTransactionType = null;
//     if (searchLower === 'inward') {
//       filterByTransactionType = 'inward';
//     } else if (searchLower === 'outward') {
//       filterByTransactionType = 'outward';
//     }
    
//     // Check if the search term is potentially an amount (numeric value)
//     const searchAmount = parseFloat(search);
//     const isSearchingByAmount = !isNaN(searchAmount);
    
//     // Initialize arrays to hold the results
//     let mappedInwardData = [];
//     let mappedOutwardData = [];
//     let totalInward = 0;
//     let totalOutward = 0;
    
//     // Only fetch inward transactions if we're not specifically filtering for outward
//     if (!filterByTransactionType || filterByTransactionType === 'inward') {
//       // Build the inward filter
//       let inwardFilter = { unit_status: 1 }; // Only fetch active records
      
//       // Add search conditions if we have a search term and are not filtering by transaction type
//       if (search && filterByTransactionType === null) {
//         if (isSearchingByAmount) {
//           // If search is numeric, search by amount
//           inwardFilter.amount = searchAmount;
//         } else {
//           // Otherwise, search by text fields
//           inwardFilter.$or = [
//             { name: { $regex: search, $options: 'i' } },
//             { email: { $regex: search, $options: 'i' } },
//             { phone_number: { $regex: search, $options: 'i' } },
//             { reference: { $regex: search, $options: 'i' } }
//           ];
//         }
//       }
      
//       // Get total count of filtered inward transactions
//       totalInward = await Unit.countDocuments(inwardFilter);
      
//       // Fetch inward transactions with filters
//       const inwardData = await Unit.find(inwardFilter)
//         .sort({ createdAt: -1 });
      
//       // Add transaction type for frontend differentiation
//       mappedInwardData = inwardData.map(item => {
//         const plainItem = item.toObject();
//         return {
//           ...plainItem,
//           transaction_type: 'inward'
//         };
//       });
//     }
    
//     // Only fetch outward transactions if we're not specifically filtering for inward
//     if (!filterByTransactionType || filterByTransactionType === 'outward') {
//       // Build the outward filter
//       let outwardFilter = { outward_status: 1 }; // Only fetch active records
      
//       // Add search conditions if we have a search term and are not filtering by transaction type
//       if (search && filterByTransactionType === null) {
//         if (isSearchingByAmount) {
//           // If search is numeric, search by amount
//           outwardFilter.amount = searchAmount;
//         } else {
//           // Otherwise, search by text fields
//           outwardFilter.$or = [
//             { name: { $regex: search, $options: 'i' } },
//             { email: { $regex: search, $options: 'i' } },
//             { description: { $regex: search, $options: 'i' } },
//             { phone_number: { $regex: search, $options: 'i' } },
//             { category_name: { $regex: search, $options: 'i' } }
//           ];
//         }
//       }
      
//       // Get total count of filtered outward transactions
//       totalOutward = await outwardModel.countDocuments(outwardFilter);
      
//       // Fetch outward transactions with filters
//       const outwardData = await outwardModel.find(outwardFilter)
//         .sort({ createdAt: -1 });
      
//       // Add transaction type for frontend differentiation
//       mappedOutwardData = outwardData.map(item => {
//         const plainItem = item.toObject();
//         return {
//           ...plainItem,
//           transaction_type: 'outward'
//         };
//       });
//     }
    
//     // Combine and sort by date
//     let allResults = [...mappedInwardData, ...mappedOutwardData].sort((a, b) => 
//       new Date(b.createdAt) - new Date(a.createdAt)
//     );
    
//     // Calculate total before pagination
//     const totalResults = totalInward + totalOutward;
    
//     // Calculate total pages
//     const totalPages = Math.ceil(totalResults / limitNum);
    
//     // If requested page exceeds total pages, use the last available page
//     const effectivePage = Math.min(currentPage, Math.max(1, totalPages));
//     const effectiveSkip = (effectivePage - 1) * limitNum;
    
//     // Apply pagination to combined results with corrected skip value
//     const results = allResults.slice(effectiveSkip, effectiveSkip + limitNum);
    
//     // Calculate summary statistics - amounts are already stored as Numbers in both models
//     const totalInwardAmount = mappedInwardData.reduce((sum, item) => sum + (item.amount || 0), 0);
//     const totalOutwardAmount = mappedOutwardData.reduce((sum, item) => sum + (item.amount || 0), 0);
    
//     return res.status(200).json({
//       success: true,
//       statusCode: 201,
//       data: results,
//       pagination: {
//         totalItems: totalResults,
//         itemsPerPage: limitNum,
//         currentPage: effectivePage, // Return the effective page
//         totalPages: totalPages
//       },
//       summary: {
//         totalInwardTransactions: totalInward,
//         totalOutwardTransactions: totalOutward,
//         totalInwardAmount,
//         totalOutwardAmount,
//         netBalance: totalInwardAmount - totalOutwardAmount
//       }
//     });
    
//   } catch (error) {
//     console.error("Error generating transaction report:", error);
//     return res.status(500).json({
//       success: false,
//       message: "Failed to generate report",
//       error: error.message
//     });
//   }
// };

export const get_inward_outward_report_list = async (req, res) => {
  try {
    const { page = 1, limit = 10, search = "" } = req.body;

    const currentPage = Math.max(1, parseInt(page));
    const limitNum = parseInt(limit);
    const skip = (currentPage - 1) * limitNum;

    const searchCleaned = search.replace(/[₹,]/g, "").trim(); // Remove ₹ and commas
    const searchAmount = parseFloat(searchCleaned);
    const isSearchingByAmount = !isNaN(searchAmount);

    const phoneRegex = /^[6-9]\d{9}$/;

    const textSearch = search && !isSearchingByAmount;

    // Shared filter logic
    const getTextFilters = (fields) => {
      return fields.map(field => ({ [field]: { $regex: search, $options: "i" } }));
    };

    // ========== INWARD ==========
    let inwardFilter = { unit_status: 1 };

    if (search) {
      if (isSearchingByAmount) {
        inwardFilter.amount = searchAmount;
      } else if (phoneRegex.test(search)) {
        inwardFilter.phone_number = search;
      } else {
        inwardFilter.$or = getTextFilters([
          "name", "email", "phone_number", "reference"
        ]);
      }
    }

    const totalInward = await Unit.countDocuments(inwardFilter);
    const inwardData = await Unit.find(inwardFilter).sort({ createdAt: -1 });
    const mappedInwardData = inwardData.map(item => ({
      ...item.toObject(),
      transaction_type: "inward"
    }));

    // ========== OUTWARD ==========
    let outwardFilter = { outward_status: 1 };

    if (search) {
      if (isSearchingByAmount) {
        outwardFilter.amount = searchAmount;
      } else if (phoneRegex.test(search)) {
        outwardFilter.phone_number = search;
      } else {
        outwardFilter.$or = getTextFilters([
          "name", "email", "phone_number", "category_name", "description"
        ]);
      }
    }

    const totalOutward = await outwardModel.countDocuments(outwardFilter);
    const outwardData = await outwardModel.find(outwardFilter).sort({ createdAt: -1 });
    const mappedOutwardData = outwardData.map(item => ({
      ...item.toObject(),
      transaction_type: "outward"
    }));

    // ========== COMBINE ==========
    let allResults = [...mappedInwardData, ...mappedOutwardData].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    const totalResults = totalInward + totalOutward;
    const totalPages = Math.ceil(totalResults / limitNum);
    const effectivePage = Math.min(currentPage, Math.max(1, totalPages));
    const effectiveSkip = (effectivePage - 1) * limitNum;
    const results = allResults.slice(effectiveSkip, effectiveSkip + limitNum);

    const totalInwardAmount = mappedInwardData.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalOutwardAmount = mappedOutwardData.reduce((sum, item) => sum + (item.amount || 0), 0);

    return res.status(200).json({
      success: true,
      statusCode: 201,
      data: results,
      pagination: {
        totalItems: totalResults,
        itemsPerPage: limitNum,
        currentPage: effectivePage,
        totalPages: totalPages
      },
      summary: {
        totalInwardTransactions: totalInward,
        totalOutwardTransactions: totalOutward,
        totalInwardAmount,
        totalOutwardAmount,
        netBalance: totalInwardAmount - totalOutwardAmount
      }
    });

  } catch (error) {
    console.error("Error generating transaction report:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate report",
      error: error.message
    });
  }
};



export const get_inward_outward_filter_report_list = async (req, res) => {
  try {
    // Extract query parameters with proper names
    const { 
      filter_category_id,       
      start_date,  // Fixed typo from star_date
      end_date     // Fixed typo from end_end
    } = req.body;
    
    // Initialize search filter
    const searchFilter = {};
    if (req.body.search_term) {
      searchFilter.$or = [
        { reference_number: { $regex: req.body.search_term, $options: 'i' } },
        { description: { $regex: req.body.search_term, $options: 'i' } }
      ];
    }
    
    // Prepare date filter if dates are provided
    const dateFilter = {};
    if (start_date && end_date) {
      dateFilter.date = {
        $gte: new Date(start_date),
        $lte: new Date(end_date)
      };
    } else if (start_date) {
      dateFilter.date = { $gte: new Date(start_date) };
    } else if (end_date) {
      dateFilter.date = { $lte: new Date(end_date) };
    }
    
    // Determine which type of transactions to fetch
    const categoryId = parseInt(filter_category_id);
    let inwardData = [];
    let outwardData = [];
    let totalInward = 0;
    let totalOutward = 0;
    let totalResults = 0;
    
    // Handle different filtering scenarios
    if (!categoryId || categoryId === 1) {
      // Fetch inward transactions
      const inwardFilter = {
        ...dateFilter,
        ...searchFilter,
        unit_status: 1  // Active status
      };
      
      // Get total count 
      totalInward = await Unit.countDocuments(inwardFilter);
      
      // Fetch inward transactions
      if (categoryId === 1 || !categoryId) {
        inwardData = await Unit.find(inwardFilter)
          .sort({ createdAt: -1 });
        
        // Add transaction type for frontend differentiation
        inwardData = inwardData.map(item => {
          const plainItem = item.toObject();
          return {
            ...plainItem,
            transaction_type: 'inward'
          };
        });
      }
    }
    
    if (!categoryId || categoryId === 2) {
      // Fetch outward transactions
      const outwardFilter = {
        ...dateFilter,
        ...searchFilter,
        outward_status: 1  // Active status
      };
      
      // Get total count
      totalOutward = await outwardModel.countDocuments(outwardFilter);
      
      // Fetch outward transactions
      if (categoryId === 2 || !categoryId) {
        outwardData = await outwardModel.find(outwardFilter)
          .sort({ createdAt: -1 });
        
        // Add transaction type for frontend differentiation
        outwardData = outwardData.map(item => {
          const plainItem = item.toObject();
          return {
            ...plainItem,
            transaction_type: 'outward'
          };
        });
      }
    }
    
    // Combine results based on filter
    let results = [];
    if (categoryId === 1) {
      results = inwardData;
      totalResults = totalInward;
    } else if (categoryId === 2) {
      results = outwardData;
      totalResults = totalOutward;
    } else {
      // Combine and sort by date if no specific category is selected
      results = [...inwardData, ...outwardData].sort((a, b) => 
        new Date(b.createdAt) - new Date(a.createdAt)
      );
      
      // Apply pagination to combined results if no specific category
      results = results.slice(skip, skip + limitNum);
      totalResults = totalInward + totalOutward;
    }
    
    // Calculate summary statistics
    const totalInwardAmount = inwardData.reduce((sum, item) => sum + (item.amount || 0), 0);
    const totalOutwardAmount = outwardData.reduce((sum, item) => sum + (item.amount || 0), 0);
    
    return res.status(200).json({
      success: true,
      statusCode:201,
      data: results,     
      summary: {
        totalInwardTransactions: totalInward,
        totalOutwardTransactions: totalOutward,
        totalInwardAmount,
        totalOutwardAmount,
        netBalance: totalInwardAmount - totalOutwardAmount
      }
    });
    
  } catch (error) {
    console.error("Error generating transaction report:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate report",
      error: error.message
    });
  }
};

