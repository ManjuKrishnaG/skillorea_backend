import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const superAdminCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const superAdminUserPoolId = process.env.SUPER_ADMIN_COGNITO_USER_POOL_ID
const superAdminClientId = process.env.SUPER_ADMIN_COGNITO_CLIENT_ID
const superAdminClientSecret = process.env.SUPER_ADMIN_COGNITO_CLIENT_SECRET
const superAdminCognito_signing_url = process.env.SUPER_ADMIN_COGNITO_SIGNING_KEY


export { superAdminCognitoIdentityServiceProvider, superAdminUserPoolId, superAdminClientId, superAdminClientSecret, superAdminCognito_signing_url }