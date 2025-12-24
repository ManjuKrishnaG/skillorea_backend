// import { Server } from "socket.io";
// import http from 'http';

// const server = http.createServer(app);
// const io = new Server(server, { cors: { origin: '*' } });

// const sessionImages = {};

// io.on('connection', (socket) => {
//   socket.on('join_session', (sessionId) => {
//     socket.join(sessionId);
//   });
// });

// export const upload_image = async(req, res) => {




//     // const { sessionId, question } = req.params;
//     // const buffer = req.file.buffer

//     // const fakeImageUrl = `https://example.com/images/${Date.now()}.jpg`


//     //  if (!sessionImages[sessionId]) sessionImages[sessionId] = [];

//     //  sessionImages[sessionId][question] = fakeImageUrl

//     //  io.to(sessionId).emit('image_uploaded', { question, imageUrl: fakeImageUrl });

//     //    res.json({ success: true, imageUrl: fakeImageUrl });


// }