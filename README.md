# NexMeet

NexMeet is a modern, real-time video conferencing and collaboration platform. It is designed to provide seamless multi-user communication with a focus on privacy, security, and interactive tools.

## ✨ Core Features

* **🎥 Multi-User Video Calling:** Low-latency, high-quality peer-to-peer video streaming powered by WebRTC.
* **🖥️ Screen Sharing:** Easily share your screen or specific application windows with other participants in the room.
* **🎨 Live Whiteboard:** A real-time, synchronized interactive whiteboard for drawing, writing, and diagramming together.
* **📁 File Sharing:** Secure, instant file sharing directly within the meeting room via Socket.io.
* **💬 Real-Time Chat:** Integrated text messaging with an intuitive UI.
* **🔒 User Authentication:** Secure register/login system backed by JWT (JSON Web Tokens) and MongoDB.
* **🔐 Data Encryption:** User passwords are encrypted at rest using `bcryptjs`. Audio, video, and screen streams are End-to-End Encrypted in transit via WebRTC DTLS/SRTP protocols.
* **🛡️ Meeting Security:** Features include password-protected rooms and host-controlled waiting rooms to prevent unauthorized access.

## 🛠️ Technology Stack

* **Frontend:** [Next.js](https://nextjs.org/) (React), TailwindCSS
* **Backend:** Custom Node.js Server (`server.js`) running alongside Next.js
* **Database:** [MongoDB Atlas](https://www.mongodb.com/) (Mongoose)
* **Real-time Communication (Signaling & Text):** [Socket.io](https://socket.io/)
* **Real-time Media (Video/Audio):** [WebRTC](https://webrtc.org/)
* **Security & Auth:** `bcryptjs`, `jsonwebtoken` (JWT)

## 🚀 Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation

1. **Clone the repository** (if applicable) or download the source code.
2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up Environment Variables:**
   Create a `.env.local` file in the root directory and add your MongoDB connection string and a random JWT secret:
   ```env
   MONGODB_URI=mongodb://your_mongodb_connection_string
   JWT_SECRET=your_super_secret_jwt_key
   ```

4. **Run the Development Server:**
   *Note: Because this app relies on a custom Socket.io server, we start it using `node server.js` via the custom dev script.*
   ```bash
   npm run dev
   ```

5. **Open the Application:**
   Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

## 💡 How to Use

1. **Register/Login:** Create a new account from the home page.
2. **Create a Room:** Click "Create Room" to instantly generate a secure meeting space. You can optionally protect it with a password or enable a Waiting Room.
3. **Invite Others:** Share the generated 7-character Room ID with your peers.
4. **Collaborate:** Use the sidebar toggles to switch between Chat, Participants, Files, and the interactive Whiteboard.

## 📄 License
This project was built as part of an internship project for CodeAlpha.
