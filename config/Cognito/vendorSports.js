import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const vendorCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const vendorUserPoolId = process.env.VENDOR_COGNITO_USER_POOL_ID
const vendorClientId = process.env.VENDOR_COGNITO_CLIENT_ID
const vendorClientSecret = process.env.VENDOR_COGNITO_CLIENT_SECRET
const vendorCognito_signing_url = process.env.VENDOR_COGNITO_SIGNING_KEY


export { vendorCognitoIdentityServiceProvider, vendorUserPoolId, vendorClientId, vendorClientSecret, vendorCognito_signing_url }