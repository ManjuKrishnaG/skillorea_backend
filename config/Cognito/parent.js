import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider'
import dotenv from 'dotenv'

dotenv.config()

const parentCognitoIdentityServiceProvider = new CognitoIdentityProviderClient({
    region : process.env.AWS_REGION,
    credentials : {
        accessKeyId: process.env.COGNITO_AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.COGNITO_AWS_SECRET_ACCESS_KEY
    }
})

const parentUserPoolId = process.env.PARENT_COGNITO_USER_POOL_ID
const parentClientId = process.env.PARENT_COGNITO_CLIENT_ID
const parentClientSecret = process.env.PARENT_COGNITO_CLIENT_SECRET
const parentCognito_signing_url = process.env.PARENT_COGNITO_SIGNING_KEY


export { parentCognitoIdentityServiceProvider, parentUserPoolId, parentClientId, parentClientSecret, parentCognito_signing_url }