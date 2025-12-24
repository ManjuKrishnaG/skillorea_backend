import Version from '../../models/AppVersion/appVersionModel.js';



const getSingleVersionRecord = async () => {
  let version = await Version.findOne();
  if (!version) {
    version = await Version.create({
      ios_version: '1.0.0',
      android_version: '1.0.0',
      force_update: true,
      title_message: 'Initial Version',
      body_message: 'Welcome to the app'
    });
  }
  return version;
};

export const getVersionInfo = async (req, res) => {
  try {
    const version = await getSingleVersionRecord();
    
    return res.status(201).json({
      status: 'success',
      statusCode: 201,
      message: 'Version information retrieved successfully',
      data: {
        ios_version: version.ios_version,
        android_version: version.android_version,
        force_update: version.force_update,
        title_message: version.title_message,
        body_message: version.body_message,
        updated_at: version.updated_at
      }
    });

  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: 'Internal server error while fetching version information',
      error: error.message,
      data: null
    });
  }
};


export const updateVersion = async (req, res) => {
  try {
    const { 
      ios_version, 
      android_version, 
      force_update, 
      title_message, 
      body_message 
    } = req.body;


    const requiredFields = ['ios_version', 'android_version', 'title_message', 'body_message'];
    const missingFields = requiredFields.filter(field => !req.body[field]);

    if (missingFields.length > 0) {
      return res.status(400).json({
        status: 'error',
        statusCode: 400,
        message: `Validation failed: Missing required fields - ${missingFields.join(', ')}`,
        data: null
      });
    }

    
    const version = await getSingleVersionRecord();

  
    version.ios_version = ios_version;
    version.android_version = android_version;
    version.force_update = force_update !== undefined ? force_update : version.force_update;
    version.title_message = title_message;
    version.body_message = body_message;

    const updatedVersion = await version.save();

    return res.status(201).json({
      status: 'success',
      statusCode: 201,
      message: 'Version updated successfully',
      data: updatedVersion
    });

  } catch (error) {
    return res.status(500).json({
      status: 'error',
      statusCode: 500,
      message: 'Internal server error while updating version',
      error: error.message,
      data: null
    });
  }
};