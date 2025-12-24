import { PublishCommand, SNSClient } from "@aws-sdk/client-sns";



const snsClient = new SNSClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY,
  },
});


export  const sendSMS = async (phoneNumber, message, templateId) => {
  try {
    console.log("Sending SMS to:", phoneNumber);
    console.log("Message:", message);
    console.log("Template ID:", templateId);
    console.log("entity id:", process.env.ENTITY_ID);
    console.log("sender id:", process.env.SENDER_ID);
    const params = {
      PhoneNumber: phoneNumber,
      Message: `${message}`,
      MessageAttributes: {
        'AWS.MM.SMS.EntityId': {
          DataType: 'String',
          StringValue: process.env.ENTITY_ID
        },
        'AWS.MM.SMS.TemplateId': {
          DataType: 'String',
          StringValue: templateId
        },
        'AWS.SNS.SMS.SenderID': {
          DataType: 'String',
          StringValue: process.env.SENDER_ID
        },
        'AWS.SNS.SMS.SMSType': {
          DataType: 'String',
          StringValue: 'Transactional'
        },
        'AWS.SNS.SMS.MaxPrice': {
          DataType: 'String',
          StringValue: '1.0'
        }
      }
    };

    const command = new PublishCommand(params);
    const response = await snsClient.send(command);
    return response;
  } catch (error) {
    console.error("Error sending SMS:", error);
    throw error;
  }
};


export const sendSMSNew = async (phoneNumber, message) => {
  try {
    const params = {
      PhoneNumber: phoneNumber,   
      Message: message,
      MessageAttributes: {
        'AWS.SNS.SMS.SMSType': {
          DataType: 'String',
          StringValue: 'Transactional'
        }
      }
    };

    const command = new PublishCommand(params);
    const response = await snsClient.send(command);

    console.log("✅ SMS sent:", response);
    return response;
  } catch (error) {
    console.error("❌ Error sending SMS:", error);
    throw error;
  }
};