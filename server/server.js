const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 8080;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ROOMS = [
  { id: 1, name: "Heathcliff's Meadow", name_iw: "האחו של הית'קליף", name_fr: "Pré de Heathcliff", maxPlayers: 50, isNewbie: false },
  { id: 2, name: "Dolphinfin's Falls", name_iw: "מפל דולפינפין", name_fr: "Chutes de Dolphinfin", maxPlayers: 50, isNewbie: false },
  { id: 3, name: "Guakamayo's Tree", name_iw: "העץ של גוואקאמיו", name_fr: "Arbre de Guakamayo", maxPlayers: 50, isNewbie: true },
  { id: 4, name: "The Shaman's Bridge", name_iw: "גשר השאמאנית", name_fr: "Pont de la Shaman", maxPlayers: 50, isNewbie: false },
  { id: 5, name: "Didier's playground", name_iw: "המגרש של דידה", name_fr: "Cour de jeu de Didier", maxPlayers: 50, isNewbie: false },
  { id: 6, name: "Bongo's Forest Band", name_iw: "מוזיקת היער של בונגו", name_fr: "Forêt de Bongo", maxPlayers: 50, isNewbie: false },
  { id: 7, name: "Assraff's Desert Oasis", name_iw: "נווה המדבר של אסרף", name_fr: "Oasis d'Assraff", maxPlayers: 50, isNewbie: false },
  { id: 8, name: "Honky's railway", name_iw: "המסילה של הונקי", name_fr: "Gare de Honky", maxPlayers: 50, isNewbie: false },
  { id: 9, name: "Big John's Coal Mine", name_iw: "המכרה של ג'ון", name_fr: "Mine du Grand John", maxPlayers: 50, isNewbie: false },
  { id: 10, name: "Thunder's Dune", name_iw: "הדיונה של ט'אנדר", name_fr: "Dune de Tonnerre", maxPlayers: 50, isNewbie: false },
  { id: 11, name: "Kat's Desert Farm", name_iw: "החווה של קאט", name_fr: "Ferme de Kat", maxPlayers: 50, isNewbie: false },
  { id: 12, name: "Gila Monster's Lair", name_iw: "המאורה של גילה", name_fr: "Tanière de G. Monster", maxPlayers: 50, isNewbie: false },
  { id: 13, name: "Bonanza's Watch", name_iw: "המשמר של בוננזה", name_fr: "Vigie de Filon", maxPlayers: 50, isNewbie: false },
  { id: 14, name: "Jenny's Bar", name_iw: "הבר של ג'ני", name_fr: "Bar de Jenny", maxPlayers: 50, isNewbie: false },
  { id: 15, name: "Blade's Style Zone", name_iw: "אזור הסטייל של בלייד", name_fr: "Salon de Blade", maxPlayers: 50, isNewbie: false },
  { id: 16, name: "Never Speaks' Tribe", name_iw: "השבט של שותק תמיד", name_fr: "Tribu de Sans Parole", maxPlayers: 50, isNewbie: false },
  { id: 17, name: "Leaf Life's Garden", name_iw: "הערוגה של ליף לייף", name_fr: "Jardin de Leaf Life", maxPlayers: 50, isNewbie: false },
  { id: 18, name: "Charles' Patrol", name_iw: "הפטרול של צ'רלס", name_fr: "Patrouille de Charles", maxPlayers: 50, isNewbie: false },
  { id: 19, name: "Yury's Landing Field", name_iw: "המנחת של יורי", name_fr: "Vigie de Filon", maxPlayers: 50, isNewbie: false },
  { id: 20, name: "JCassiopeia's Lookout", name_iw: "המצפה של קסיופיאה", name_fr: "Bar de Jenny", maxPlayers: 50, isNewbie: false },
  { id: 21, name: "Dolcineah's Windmill", name_iw: "התחנה של דולצינאה", name_fr: "Salon de Blade", maxPlayers: 50, isNewbie: false },
  { id: 22, name: "Sunny's Lab", name_iw: "המעבדה של סאני", name_fr: "Tribu de Sans Parole", maxPlayers: 50, isNewbie: false },
  { id: 23, name: "Pierre's Nursery", name_iw: "המשתלה של פייר", name_fr: "Jardin de Leaf Life", maxPlayers: 50, isNewbie: false },
  { id: 24, name: "Pump's Mine", name_iw: "המכרה של פאמפ", name_fr: "Patrouille de Charles", maxPlayers: 50, isNewbie: false }
];

const roomsState = new Map();
ROOMS.forEach(room => {
  roomsState.set(room.id, { players: [], chatHistory: [] });
});

const users = new Map();
const connectedUsers = new Map();
const userSockets = new Map();
let nextUserId = 1;

function createResponse(type, data = {}) {
  return JSON.stringify({ type, timestamp: Date.now(), ...data });
}

function broadcast(roomId, message, excludeOdId = null) {
  connectedUsers.forEach((user, ws) => {
    if (user.roomId === roomId && user.odId !== excludeOdId && ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  });
}

function findSocketByUsername(username) {
  for (const [socket, user] of connectedUsers.entries()) {
    if (user.username === username) return socket;
  }
  return null;
}

function handleMessage(ws, data) {
  try {
    const msg = typeof data === 'string' ? JSON.parse(data) : data;
    const user = connectedUsers.get(ws);
    const action = msg.action || msg.cmd || msg.type;

    switch (action) {
      case 'login':
      case 'handshake':
        handleLogin(ws, msg);
        break;
      case 'register':
        handleRegister(ws, msg);
        break;
      case 'join_room':
      case 'joinRoom':
        handleJoinRoom(ws, msg);
        break;
      case 'leave_room':
      case 'leaveRoom':
        handleLeaveRoom(ws);
        break;
      case 'chat':
      case 'sendChat':
      case 'publicMessage':
        handleChat(ws, msg);
        break;
      case 'get_rooms':
      case 'getRooms':
        handleGetRooms(ws);
        break;
      case 'get_players':
      case 'getPlayers':
        handleGetPlayers(ws, msg);
        break;
      case 'get_user_data':
      case 'getUserData':
        handleGetUserData(ws, msg);
        break;
      case 'move_player':
      case 'movePlayer':
        handleMovePlayer(ws, msg);
        break;
      case 'trade_request':
      case 'tradeRequest':
        handleTradeRequest(ws, msg);
        break;
      case 'trade_accept':
      case 'tradeAccept':
        handleTradeAccept(ws, msg);
        break;
      case 'trade_cancel':
      case 'tradeCancel':
        handleTradeCancel(ws, msg);
        break;
      case 'send_item':
      case 'sendItem':
        handleSendItem(ws, msg);
        break;
      case 'use_item':
      case 'useItem':
        handleUseItem(ws, msg);
        break;
      case 'buy_item':
      case 'buyItem':
        handleBuyItem(ws, msg);
        break;
      case 'get_inventory':
      case 'getInventory':
        handleGetInventory(ws);
        break;
      case 'ping':
        ws.send(createResponse('pong', { time: Date.now() }));
        break;
      default:
        ws.send(createResponse('error', { code: 1, message: 'Unknown action: ' + action }));
    }
  } catch (e) {
    console.error('Error:', e);
    ws.send(createResponse('error', { code: 2, message: 'Invalid message' }));
  }
}

function handleLogin(ws, msg) {
  const { username, password } = msg;
  const user = users.get(username);

  if (!user) {
    ws.send(createResponse('login_error', { message: 'User not found' }));
    return;
  }

  if (!bcrypt.compareSync(password, user.password)) {
    ws.send(createResponse('login_error', { message: 'Invalid password' }));
    return;
  }

  user.lastLogin = new Date().toISOString();
  const odId = uuidv4();
  const userData = {
    id: user.id,
    odId,
    username: user.username,
    email: user.email,
    avatarId: user.avatarId,
    level: user.level,
    experience: user.experience,
    coins: user.coins,
    items: user.items,
    achievements: user.achievements,
    friends: user.friends
  };

  connectedUsers.set(ws, userData);
  userSockets.set(user.id, ws);

  ws.send(createResponse('login_success', { user: userData, rooms: ROOMS }));
}

function handleRegister(ws, msg) {
  const { username, password, email, avatarId } = msg;

  if (users.has(username)) {
    ws.send(createResponse('register_error', { message: 'Username already taken' }));
    return;
  }

  const id = nextUserId++;
  const hashedPassword = bcrypt.hashSync(password, 10);

  const userData = {
    id,
    username,
    password: hashedPassword,
    email: email || null,
    avatarId: avatarId || 1,
    level: 1,
    experience: 0,
    coins: 100,
    items: [],
    achievements: [],
    friends: [],
    createdAt: new Date().toISOString(),
    lastLogin: null
  };

  users.set(username, userData);

  const odId = uuidv4();
  const responseData = {
    id,
    odId,
    username,
    email: userData.email,
    avatarId: userData.avatarId,
    level: 1,
    experience: 0,
    coins: 100,
    items: [],
    achievements: [],
    friends: []
  };

  connectedUsers.set(ws, responseData);
  userSockets.set(id, ws);

  ws.send(createResponse('register_success', { user: responseData }));
}

function handleJoinRoom(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) {
    ws.send(createResponse('error', { code: 3, message: 'Not logged in' }));
    return;
  }

  const roomId = msg.roomId;
  const room = ROOMS.find(r => r.id === roomId);

  if (!room) {
    ws.send(createResponse('error', { code: 4, message: 'Room not found' }));
    return;
  }

  if (user.roomId) handleLeaveRoom(ws);

  const roomState = roomsState.get(roomId);
  if (roomState.players.length >= room.maxPlayers) {
    ws.send(createResponse('error', { code: 5, message: 'Room is full' }));
    return;
  }

  user.roomId = roomId;
  user.x = 100 + Math.random() * 600;
  user.y = 100 + Math.random() * 400;

  const playerInfo = {
    odId: user.odId,
    id: user.id,
    username: user.username,
    avatarId: user.avatarId,
    level: user.level,
    x: user.x,
    y: user.y,
    mood: 'happy'
  };

  roomState.players.push(playerInfo);

  ws.send(createResponse('room_joined', {
    room,
    players: roomState.players,
    chatHistory: roomState.chatHistory.slice(-50)
  }));

  broadcast(roomId, createResponse('player_joined', { player: playerInfo }), user.odId);
  ws.send(createResponse('room_notification', { message: `Welcome to ${room.name_iw || room.name}!`, roomId }));
}

function handleLeaveRoom(ws) {
  const user = connectedUsers.get(ws);
  if (!user || !user.roomId) return;

  const roomId = user.roomId;
  const roomState = roomsState.get(roomId);

  if (roomState) {
    roomState.players = roomState.players.filter(p => p.odId !== user.odId);
  }

  broadcast(roomId, createResponse('player_left', { odId: user.odId, username: user.username }));
  user.roomId = null;
  ws.send(createResponse('room_left', {}));
}

function handleChat(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user || !user.roomId) return;

  const roomState = roomsState.get(user.roomId);
  const chatMessage = {
    id: Date.now(),
    odId: user.odId,
    username: user.username,
    avatarId: user.avatarId,
    message: (msg.message || msg.text || '').substring(0, 500),
    timestamp: Date.now()
  };

  roomState.chatHistory.push(chatMessage);
  if (roomState.chatHistory.length > 100) roomState.chatHistory.shift();

  broadcast(user.roomId, createResponse('chat_message', chatMessage));
}

function handleGetRooms(ws) {
  const roomsInfo = ROOMS.map(room => {
    const state = roomsState.get(room.id);
    return { ...room, playerCount: state.players.length, isFull: state.players.length >= room.maxPlayers };
  });
  ws.send(createResponse('rooms_list', { rooms: roomsInfo }));
}

function handleGetPlayers(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const roomId = msg.roomId || user.roomId;
  if (!roomId) {
    ws.send(createResponse('error', { code: 6, message: 'Not in a room' }));
    return;
  }

  const state = roomsState.get(roomId);
  ws.send(createResponse('players_list', { roomId, players: state.players }));
}

function handleGetUserData(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const targetUsername = msg.username || user.username;
  const dbUser = users.get(targetUsername);

  if (!dbUser) {
    ws.send(createResponse('error', { code: 7, message: 'User not found' }));
    return;
  }

  ws.send(createResponse('user_data', {
    user: {
      id: dbUser.id,
      username: dbUser.username,
      avatarId: dbUser.avatarId,
      level: dbUser.level,
      experience: dbUser.experience,
      coins: dbUser.coins,
      items: dbUser.items,
      achievements: dbUser.achievements,
      createdAt: dbUser.createdAt
    }
  }));
}

function handleMovePlayer(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user || !user.roomId) return;

  if (typeof msg.x === 'number') user.x = msg.x;
  if (typeof msg.y === 'number') user.y = msg.y;
  if (msg.mood) user.mood = msg.mood;

  const roomState = roomsState.get(user.roomId);
  const player = roomState.players.find(p => p.odId === user.odId);
  if (player) {
    player.x = user.x;
    player.y = user.y;
    player.mood = user.mood;
  }

  broadcast(user.roomId, createResponse('player_moved', {
    odId: user.odId,
    x: user.x,
    y: user.y,
    mood: user.mood
  }), user.odId);
}

function handleTradeRequest(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const { targetUsername, itemId } = msg;
  const targetSocket = findSocketByUsername(targetUsername);

  if (!targetSocket) {
    ws.send(createResponse('error', { code: 8, message: 'User not online' }));
    return;
  }

  targetSocket.send(createResponse('trade_request', {
    fromUsername: user.username,
    fromOdId: user.odId,
    itemId
  }));

  ws.send(createResponse('trade_sent', { targetUsername, itemId }));
}

function handleTradeAccept(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const { fromUsername, itemId, accept } = msg;
  const fromSocket = findSocketByUsername(fromUsername);

  if (!fromSocket) {
    ws.send(createResponse('error', { code: 8, message: 'User not online' }));
    return;
  }

  const fromUser = connectedUsers.get(fromSocket);
  const dbFromUser = users.get(fromUsername);
  const dbToUser = users.get(user.username);

  if (accept) {
    const fromItems = dbFromUser.items;
    const toItems = dbToUser.items;

    const itemIndex = fromItems.findIndex(i => i.id === itemId);
    if (itemIndex === -1) {
      ws.send(createResponse('error', { code: 9, message: 'Item not found' }));
      return;
    }

    const item = fromItems.splice(itemIndex, 1)[0];
    toItems.push(item);

    fromSocket.send(createResponse('trade_completed', { toUsername: user.username, item }));
    ws.send(createResponse('trade_completed', { fromUsername: user.username, item }));
  } else {
    fromSocket.send(createResponse('trade_rejected', { byUsername: user.username }));
  }
}

function handleTradeCancel(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const targetSocket = findSocketByUsername(msg.targetUsername);
  if (targetSocket) {
    targetSocket.send(createResponse('trade_cancelled', { byUsername: user.username }));
  }
  ws.send(createResponse('trade_cancelled', { targetUsername: msg.targetUsername }));
}

function handleSendItem(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const { targetUsername, itemId } = msg;
  const dbUser = users.get(user.username);
  const items = dbUser.items;

  const itemIndex = items.findIndex(i => i.id === itemId);
  if (itemIndex === -1) {
    ws.send(createResponse('error', { code: 9, message: 'Item not found' }));
    return;
  }

  const item = items.splice(itemIndex, 1)[0];

  const targetDbUser = users.get(targetUsername);
  if (targetDbUser) {
    targetDbUser.items.push(item);
  }

  const targetSocket = findSocketByUsername(targetUsername);
  if (targetSocket) {
    targetSocket.send(createResponse('item_received', {
      fromUsername: user.username,
      fromOdId: user.odId,
      item
    }));
  }

  user.items = items;
  ws.send(createResponse('item_sent', { item }));
  broadcast(user.roomId, createResponse('item_gift_sent', {
    fromUsername: user.username,
    toUsername: targetUsername,
    itemId
  }), user.odId);
}

function handleUseItem(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const { itemId } = msg;
  const dbUser = users.get(user.username);
  const items = dbUser.items;

  const itemIndex = items.findIndex(i => i.id === itemId);
  if (itemIndex === -1) {
    ws.send(createResponse('error', { code: 9, message: 'Item not found' }));
    return;
  }

  const item = items[itemIndex];
  let result = { used: true, item };

  switch (item.type) {
    case 'coin':
    case 'coins':
      const coinValue = item.value || 10;
      dbUser.coins += coinValue;
      user.coins = dbUser.coins;
      result.reward = { type: 'coins', amount: coinValue };
      break;
    case 'experience':
    case 'exp':
      const expValue = item.value || 50;
      dbUser.experience += expValue;
      user.experience = dbUser.experience;
      checkLevelUp(ws, user, dbUser);
      result.reward = { type: 'experience', amount: expValue };
      break;
    default:
      result.used = false;
      ws.send(createResponse('error', { code: 10, message: 'Cannot use this item' }));
      return;
  }

  items.splice(itemIndex, 1);
  dbUser.items = items;
  user.items = items;

  ws.send(createResponse('item_used', result));
}

function checkLevelUp(ws, user, dbUser) {
  const expNeeded = user.level * 100;
  if (dbUser.experience >= expNeeded) {
    dbUser.level++;
    dbUser.experience -= expNeeded;
    user.level = dbUser.level;
    user.experience = dbUser.experience;

    ws.send(createResponse('level_up', { newLevel: user.level, newExperience: user.experience }));

    if (user.roomId) {
      broadcast(user.roomId, createResponse('player_level_up', {
        odId: user.odId,
        username: user.username,
        newLevel: user.level
      }), user.odId);
    }
  }
}

function handleBuyItem(ws, msg) {
  const user = connectedUsers.get(ws);
  if (!user) return;

  const { itemId, price } = msg;
  const dbUser = users.get(user.username);

  if (dbUser.coins < price) {
    ws.send(createResponse('error', { code: 11, message: 'Not enough coins' }));
    return;
  }

  const item = { id: uuidv4(), type: 'coin', value: 10, name: 'Coin Pack' };
  dbUser.items.push(item);
  dbUser.coins -= price;

  user.coins = dbUser.coins;
  user.items = dbUser.items;

  ws.send(createResponse('item_purchased', { item, newCoins: user.coins }));
}

function handleGetInventory(ws) {
  const user = connectedUsers.get(ws);
  if (!user) return;
  ws.send(createResponse('inventory', { items: user.items, coins: user.coins }));
}

wss.on('connection', (ws) => {
  console.log('New connection');

  ws.on('message', (data) => handleMessage(ws, data.toString()));

  ws.on('close', () => {
    const user = connectedUsers.get(ws);
    if (user) {
      if (user.roomId) handleLeaveRoom(ws);
      userSockets.delete(user.id);
    }
    connectedUsers.delete(ws);
  });

  ws.on('error', (error) => console.error('WebSocket error:', error));
});

app.get('/api/rooms', (req, res) => {
  const roomsInfo = ROOMS.map(room => {
    const state = roomsState.get(room.id);
    return { ...room, playerCount: state.players.length, isFull: state.players.length >= room.maxPlayers };
  });
  res.json(roomsInfo);
});

app.get('/api/room/:id', (req, res) => {
  const roomId = parseInt(req.params.id);
  const room = ROOMS.find(r => r.id === roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const state = roomsState.get(roomId);
  res.json({ ...room, playerCount: state.players.length, players: state.players });
});

app.get('/api/user/:username', (req, res) => {
  const dbUser = users.get(req.params.username);
  if (!dbUser) return res.status(404).json({ error: 'User not found' });
  res.json({
    id: dbUser.id,
    username: dbUser.username,
    avatarId: dbUser.avatarId,
    level: dbUser.level,
    experience: dbUser.experience,
    coins: dbUser.coins,
    achievements: dbUser.achievements,
    createdAt: dbUser.createdAt
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = users.get(username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  res.json({ id: user.id, username: user.username, avatarId: user.avatarId, level: user.level, coins: user.coins });
});

app.post('/api/auth/register', (req, res) => {
  const { username, password, email } = req.body;
  if (users.has(username)) return res.status(400).json({ error: 'Username already taken' });
  const id = nextUserId++;
  const hashedPassword = bcrypt.hashSync(password, 10);
  const user = { id, username, password: hashedPassword, email, avatarId: 1, level: 1, coins: 100, items: [], achievements: [], friends: [], createdAt: new Date().toISOString() };
  users.set(username, user);
  res.json({ id, username, avatarId: 1, level: 1, coins: 100 });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log(`\n╔═══════════════════════════════════════════╗`);
  console.log(`║          EKOLOKO SERVER  v1.0           ║`);
  console.log(`╠═══════════════════════════════════════════╣`);
  console.log(`║  HTTP:     http://localhost:${PORT}         ║`);
  console.log(`║  Rooms:    24 channels available         ║`);
  console.log(`╚═══════════════════════════════════════════╝\n`);
});
