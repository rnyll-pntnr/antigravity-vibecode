# Next.js Firebase Authentication App

This is a Next.js 14 application with Firebase Authentication and Tailwind CSS.

## Features

- **Authentication**: Sign up, Sign in, and Sign out using Email/Password and Google.
- **Protected Routes**: Dashboard is accessible only to authenticated users.
- **Modern UI**: Styled with Tailwind CSS.
- **State Management**: React Context for global authentication state.

## Setup Instructions

1. **Clone the repository** (if applicable) or navigate to the project directory.

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Firebase**:
   - Create a project in the [Firebase Console](https://console.firebase.google.com/).
   - Enable **Authentication** and set up **Email/Password** and **Google** sign-in providers.
   - Copy your Firebase project configuration keys.

4. **Environment Variables**:
   - Rename `.env.example` to `.env.local`:
     ```bash
     cp .env.example .env.local
     ```
   - Open `.env.local` and fill in your Firebase configuration values.

5. **Run the development server**:
   ```bash
   npm run dev
   ```

6. **Open the app**:
   - Visit [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

- `app/`: Next.js App Router pages and layouts.
- `components/`: Reusable UI components (Navbar).
- `context/`: React Context for authentication (`AuthContext`).
- `lib/`: Firebase initialization (`firebase.ts`).

## Firestore Messaging

This app includes a real-time messaging feature using Cloud Firestore.

### 1. Enable Firestore
- Go to your Firebase Console.
- Navigate to **Firestore Database**.
- Click **Create Database**.
- Start in **production mode**.

### 2. Security Rules
To ensure users can only send messages as themselves and read messages they are involved in, publish the following security rules in the **Rules** tab of Firestore:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /messages/{messageId} {
      // Allow read if user is sender or recipient
      allow read: if request.auth != null && (
        request.auth.uid == resource.data.senderId ||
        request.auth.uid == resource.data.recipientId
      );
      
      // Allow create if user is authenticated and senderId matches their UID
      allow create: if request.auth != null && 
                    request.resource.data.senderId == request.auth.uid;
    }
  }
}
```

### 3. Testing Messaging
1. Open the app in two different browsers (or one Incognito window).
2. Log in with **User A** in the first window.
3. Log in with **User B** in the second window.
4. Copy **User B's User ID** from their Dashboard.
5. Paste the ID into **User A's** "Recipient UID" field.
6. Send a message and watch it appear in real-time!
