import config from '../db.config/db.config.js';
import { uid } from 'uid';

export const successResponse = (responseMessage) => ({
  result: 'Success',
  responseObj: {
    responseId: uid(16),
    responseTs: `${Math.floor(Date.now() / 1000)}`,
    responseApiVersion: config.appVersion,
    responseCode: 201,
    responseMessage: 'successfully done',
    responseDataParams: {
      data: responseMessage,
    },
  },
});

export const errorResponse = (errorMessage) => ({
  result: 'Error',
  responseObj: {
    responseId: uid(16),
    responseTs: `${Math.floor(Date.now() / 1000)}`,
    responseApiVersion: config.appVersion,
    responseCode: 401,
    responseMessage: 'Error in Process',
    responseDataParams: {
      data: errorMessage,
    },
  },
});

export const warningResponse = (warningMessage) => ({
  result: 'Warning',
  responseObj: {
    responseId: uid(16),
    responseTs: `${Math.floor(Date.now() / 1000)}`,
    responseApiVersion: config.appVersion,
    responseCode: 501,
    responseMessage: 'Ran with Warnings',
    responseDataParams: {
      data: warningMessage,
    },
  },
});
