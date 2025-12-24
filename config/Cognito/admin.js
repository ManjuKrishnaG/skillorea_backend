import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const adminCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const adminUserPoolId = process.env.ADMIN_COGNITO_USER_POOL_ID
const adminClientId = process.env.ADMIN_COGNITO_CLIENT_ID
const adminClientSecret = process.env.ADMIN_COGNITO_CLIENT_SECRET
const adminCognito_signing_url = process.env.ADMIN_COGNITO_SIGNING_KEY


export { adminCognitoIdentityServiceProvider, adminUserPoolId, adminClientId, adminClientSecret, adminCognito_signing_url }