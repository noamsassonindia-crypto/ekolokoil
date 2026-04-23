const net = require('net');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { createUserStore } = require('./userStore');

const TCP_PORT = 9339;
const HTTP_PORT = 8080;
const BLUEBOX_PORT = 8080;
const DEFAULT_ZONE = 'Ekoloko';
const SFS_SERVER_VERSION = '1.6.5';
const SOCKET_POLICY_XML = `<cross-domain-policy><allow-access-from domain="*" to-ports="${TCP_PORT},${HTTP_PORT},443,843" /></cross-domain-policy>`;
const PLAY_ROOT = path.resolve(__dirname, '..', 'play.ekoloko.com');
const DATA_ROOT = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_ROOT, 'ekoloko.sqlite');

const SFS_PACKET_TYPES = {
  0: 'ZERO',
  1: 'BOOL',
  2: 'BYTE',
  3: 'INT',
  4: 'LONG',
  5: 'FLOAT',
  6: 'DOUBLE',
  7: 'UTF_STRING',
  8: 'BOOL_ARRAY',
  9: 'BYTE_ARRAY',
  10: 'INT_ARRAY',
  11: 'LONG_ARRAY',
  12: 'FLOAT_ARRAY',
  13: 'DOUBLE_ARRAY',
  14: 'UTF_STRING_ARRAY',
  15: 'SQ_OBJECT',
  16: 'SQ_ARRAY',
  17: 'LAST'
};

const SFS_COMMANDS = {
  0: 'HANDSHAKE',
  1: 'LOGIN',
  2: 'LOGOUT',
  3: 'GET_ROOM_LIST',
  4: 'JOIN_ROOM',
  5: 'CREATE_ROOM',
  6: 'LEAVE_ROOM',
  7: 'PRIVATE_MESSAGE',
  8: 'PUBLIC_MESSAGE',
  9: 'PLAYER_TO_SPEC',
  10: 'SPECTATOR_TO_PLAYER',
  11: 'CHANGE_ROOM_CAPACITY',
  12: 'CHANGE_USER_CAPACITY',
  13: 'INSTANT_ACTION',
  14: 'INVITATION_REPLY',
  15: 'WEBRTCoffer',
  16: 'WEBRTCanswer',
  17: 'WEBRTCcandidate',
  18: 'MODERATOR_MESSAGE',
  19: 'ADMIN_MESSAGE',
  20: 'KICK',
  21: 'BAN',
  22: 'DISCONNECT',
  23: 'SUBSCRIBE_ROOM_GROUP',
  24: 'UNSUBSCRIBE_ROOM_GROUP',
  25: 'SUBSCRIBE_USER_COUNT',
  26: 'PING_PONG',
  27: 'GET_ROOM_LIST',
  28: 'FIND_USERS',
  29: 'PING',
  30: 'RENAME_ROOM',
  31: 'EXTENSION',
  32: 'EXTENSION_RESPONSE',
  33: 'ROOM_VARIABLES_UPDATE',
  34: 'USER_VARIABLES_UPDATE',
  35: 'SET_ROOM_VARIABLES',
  36: 'SET_USER_VARIABLES',
  37: 'START_GAME',
  38: 'STOP_GAME',
  39: 'INVITATION',
  40: 'CREATE_GAME',
  41: 'PLAYER_READY',
  42: 'TOGGLE_FRIEND',
  43: 'INIT_UPDATED',
  44: 'UPDATE_FRIENDSHIP',
  45: 'BLOCK_USER',
  46: 'UNBLOCK_USER',
  47: 'TURN',
  48: 'MOVE',
  49: 'ADD_TO_ROOM',
  50: 'WATCHERS_MESSAGE',
  51: 'LAST'
};

const ZONES = [
  { id: 1, name: 'Zone1', rooms: [] },
  { id: 2, name: 'Zone2', rooms: [] },
  { id: 3, name: 'Zone3', rooms: [] }
];

const CHANNELS = [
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

const users = new Map();
const sessions = new Map();
const rooms = new Map();
const buddies = new Map();
let userStore = null;
let nextUserId = 1;

CHANNELS.forEach(ch => {
  rooms.set(ch.id, {
    ...ch,
    players: [],
    variables: {},
    isGame: false,
    isTemp: false
  });
});

function normalizeUserRecord(record) {
  return {
    id: Number(record.id) || 0,
    odId: record.odId || uuidv4(),
    username: String(record.username || '').trim(),
    password: record.password || '',
    email: record.email || null,
    avatarId: Number(record.avatarId) || 1,
    level: Number(record.level) || 1,
    experience: Number(record.experience) || 0,
    coins: Number(record.coins) || 100,
    items: Array.isArray(record.items) ? record.items : [],
    achievements: Array.isArray(record.achievements) ? record.achievements : [],
    friends: Array.isArray(record.friends) ? record.friends : [],
    userVars: record.userVars && typeof record.userVars === 'object' ? record.userVars : {},
    createdAt: record.createdAt || new Date().toISOString(),
    lastLogin: record.lastLogin || null
  };
}

function persistUser(user) {
  if (!userStore || !user || !user.username) {
    return user;
  }

  const normalized = normalizeUserRecord(user);
  const stored = userStore.upsertUser(normalized);
  users.set(stored.username, stored);
  nextUserId = Math.max(nextUserId, stored.id + 1);
  return stored;
}

function loadPersistedUsers() {
  if (!userStore) {
    return;
  }

  const storedUsers = userStore.getAllUsers();
  for (const storedUser of storedUsers) {
    const normalized = normalizeUserRecord(storedUser);
    users.set(normalized.username, normalized);
    nextUserId = Math.max(nextUserId, normalized.id + 1);
  }
}

function createUserAccount(username, password, options = {}) {
  const normalizedUsername = String(username || '').trim();
  if (!normalizedUsername) {
    return { success: false, error: 'Username is required' };
  }

  if (users.has(normalizedUsername)) {
    return { success: false, error: 'Username already exists' };
  }

  const hashedPassword = bcrypt.hashSync(password || 'default', 10);
  const user = persistUser({
    id: nextUserId++,
    odId: uuidv4(),
    username: normalizedUsername,
    password: hashedPassword,
    email: options.email || null,
    avatarId: options.avatarId || 1,
    level: 1,
    experience: 0,
    coins: 100,
    items: [],
    achievements: [],
    friends: [],
    userVars: {},
    createdAt: new Date().toISOString(),
    lastLogin: null
  });

  return { success: true, user };
}

function verifyUserCredentials(username, password) {
  const normalizedUsername = String(username || '').trim();
  const user = users.get(normalizedUsername);

  if (!user) {
    return { success: false, error: 'User not found' };
  }

  if (!bcrypt.compareSync(password || '', user.password)) {
    return { success: false, error: 'Invalid password' };
  }

  return { success: true, user };
}

function generateSessionToken() {
  return uuidv4().replace(/-/g, '');
}

function createSFSObject(data = {}) {
  const obj = {};
  for (const [key, value] of Object.entries(data)) {
    obj[key] = value;
  }
  return obj;
}

function encodeSFSMessage(cmd, data) {
  const buf = Buffer.alloc(65535);
  let offset = 0;

  buf.writeUInt8(0x5A, offset++);
  buf.writeUInt8(0x02, offset++);
  buf.writeUInt8(0x00, offset++);
  
  const payload = JSON.stringify({ cmd, data, timestamp: Date.now() });
  const payloadLength = Buffer.byteLength(payload, 'utf8');
  buf.writeUInt16BE(payloadLength, offset);
  offset += 2;
  
  buf.write(payload, offset, 'utf8');
  offset += payloadLength;
  
  return buf.slice(0, offset);
}

function decodeSFSMessage(buffer) {
  try {
    if (buffer.length < 5) return null;
    
    const header = buffer.readUInt8(0);
    if (header !== 0x5A) return null;
    
    const length = buffer.readUInt16BE(3);
    const payload = buffer.toString('utf8', 5, 5 + length);
    
    return JSON.parse(payload);
  } catch (e) {
    return null;
  }
}

function extractSFSMessages(buffer) {
  const messages = [];
  let offset = 0;

  while (offset < buffer.length) {
    if (buffer.length - offset < 5) break;

    if (buffer.readUInt8(offset) !== 0x5A) {
      offset++;
      continue;
    }

    const payloadLength = buffer.readUInt16BE(offset + 3);
    const packetLength = 5 + payloadLength;

    if (buffer.length - offset < packetLength) break;

    const packet = buffer.slice(offset, offset + packetLength);
    const decoded = decodeSFSMessage(packet);
    if (decoded) {
      messages.push(decoded);
    }

    offset += packetLength;
  }

  return {
    messages,
    remaining: buffer.slice(offset)
  };
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeXmlEntities(value = '') {
  return String(value)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function wrapCData(value = '') {
  return `<![CDATA[${String(value ?? '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
}

function stripCData(value = '') {
  const trimmed = String(value).trim();
  const match = trimmed.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/i);
  return match ? match[1] : trimmed;
}

function parseXmlAttributes(fragment = '') {
  const attrs = {};
  const regex = /([A-Za-z_:][\w:.-]*)\s*=\s*(['"])([\s\S]*?)\2/g;
  let match;

  while ((match = regex.exec(fragment)) !== null) {
    attrs[match[1]] = decodeXmlEntities(match[3]);
  }

  return attrs;
}

function findTagEnd(xml, startIndex) {
  return xml.indexOf('>', startIndex);
}

function extractNestedXmlNode(xml, startIndex, tagName) {
  const openEnd = findTagEnd(xml, startIndex);
  if (openEnd === -1) return null;

  const openTag = xml.slice(startIndex, openEnd + 1);
  const selfClosing = /\/>$/.test(openTag);
  const attrs = parseXmlAttributes(openTag);

  if (selfClosing) {
    return {
      attrs,
      inner: '',
      start: startIndex,
      end: openEnd + 1
    };
  }

  let depth = 1;
  let cursor = openEnd + 1;
  const closeTag = `</${tagName}>`;

  while (depth > 0) {
    const nextOpen = xml.indexOf(`<${tagName}`, cursor);
    const nextClose = xml.indexOf(closeTag, cursor);

    if (nextClose === -1) return null;

    if (nextOpen !== -1 && nextOpen < nextClose) {
      const nestedOpenEnd = findTagEnd(xml, nextOpen);
      if (nestedOpenEnd === -1) return null;

      const nestedOpenTag = xml.slice(nextOpen, nestedOpenEnd + 1);
      if (!/\/>$/.test(nestedOpenTag)) {
        depth += 1;
      }
      cursor = nestedOpenEnd + 1;
      continue;
    }

    depth -= 1;
    cursor = nextClose + closeTag.length;
  }

  return {
    attrs,
    inner: xml.slice(openEnd + 1, cursor - closeTag.length),
    start: startIndex,
    end: cursor
  };
}

function extractXmlTag(xml, tagName) {
  const startIndex = xml.search(new RegExp(`<${tagName}\\b`, 'i'));
  if (startIndex === -1) return null;
  return extractNestedXmlNode(xml, startIndex, tagName);
}

function extractXmlTagText(xml, tagName) {
  const tag = extractXmlTag(xml, tagName);
  if (!tag) return '';
  return decodeXmlEntities(stripCData(tag.inner));
}

function parseTypedXmlValue(type, value) {
  const normalized = decodeXmlEntities(stripCData(value));

  switch (type) {
    case 'n': {
      const num = Number(normalized);
      return Number.isNaN(num) ? 0 : num;
    }
    case 'b':
      return normalized === '1' || normalized.toLowerCase() === 'true';
    case 'x':
      return null;
    default:
      return normalized;
  }
}

function convertObjectToArray(obj) {
  const keys = Object.keys(obj);
  if (!keys.length) return [];

  const numericKeys = keys
    .filter(key => /^\d+$/.test(key))
    .map(key => Number(key))
    .sort((a, b) => a - b);

  if (numericKeys.length === keys.length) {
    return numericKeys.map(key => obj[String(key)]);
  }

  return keys.map(key => obj[key]);
}

function parseNamedXmlCollection(xml) {
  const result = {};
  let cursor = 0;

  while (cursor < xml.length) {
    const nextOpen = xml.indexOf('<', cursor);
    if (nextOpen === -1) break;

    if (xml.startsWith('<!--', nextOpen)) {
      const commentEnd = xml.indexOf('-->', nextOpen);
      cursor = commentEnd === -1 ? xml.length : commentEnd + 3;
      continue;
    }

    if (xml.startsWith('<var', nextOpen)) {
      const node = extractNestedXmlNode(xml, nextOpen, 'var');
      if (!node) break;

      const name = node.attrs.n || node.attrs.name;
      if (name) {
        result[name] = parseTypedXmlValue(node.attrs.t, node.inner);
      }
      cursor = node.end;
      continue;
    }

    if (xml.startsWith('<obj', nextOpen)) {
      const node = extractNestedXmlNode(xml, nextOpen, 'obj');
      if (!node) break;

      const name = node.attrs.o || node.attrs.n || node.attrs.name;
      const parsedValue = parseNamedXmlCollection(node.inner);

      if (name) {
        result[name] = node.attrs.t === 'a' ? convertObjectToArray(parsedValue) : parsedValue;
      }
      cursor = node.end;
      continue;
    }

    cursor = nextOpen + 1;
  }

  return result;
}

function parseVarsXml(xml) {
  const tag = extractXmlTag(xml, 'vars');
  if (!tag) return {};
  return parseNamedXmlCollection(tag.inner);
}

function parseDataObjectXml(xml) {
  const payload = decodeXmlEntities(stripCData(xml));
  const tag = extractXmlTag(payload, 'dataObj');
  if (!tag) return {};
  return parseNamedXmlCollection(tag.inner);
}

function inferXmlValueType(value) {
  if (value === null || value === undefined) return 'x';
  if (typeof value === 'number') return 'n';
  if (typeof value === 'boolean') return 'b';
  return 's';
}

function serializeNamedXmlValue(name, value) {
  if (Array.isArray(value)) {
    return `<obj o='${escapeXml(name)}' t='a'>${value.map((entry, index) => serializeNamedXmlValue(String(index), entry)).join('')}</obj>`;
  }

  if (value && typeof value === 'object') {
    return `<obj o='${escapeXml(name)}' t='o'>${Object.entries(value).map(([childName, childValue]) => serializeNamedXmlValue(childName, childValue)).join('')}</obj>`;
  }

  const type = inferXmlValueType(value);
  if (type === 'x') {
    return `<var n='${escapeXml(name)}' t='x' />`;
  }

  return `<var n='${escapeXml(name)}' t='${type}'>${wrapCData(value)}</var>`;
}

function serializeVarsXml(vars = {}) {
  const entries = Object.entries(vars || {});
  if (!entries.length) {
    return '<vars />';
  }

  return `<vars>${entries.map(([name, value]) => serializeNamedXmlValue(name, value)).join('')}</vars>`;
}

function serializeDataObjectXml(data = {}) {
  return `<dataObj>${Object.entries(data || {}).map(([name, value]) => serializeNamedXmlValue(name, value)).join('')}</dataObj>`;
}

function buildSmartFoxXmlMessage(type, action, roomId, inner = '', extraBodyAttrs = {}) {
  const bodyAttrs = {
    action,
    r: roomId,
    ...extraBodyAttrs
  };

  const attrString = Object.entries(bodyAttrs)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${key}='${escapeXml(value)}'`)
    .join(' ');

  return `<msg t='${escapeXml(type)}'><body ${attrString}>${inner}</body></msg>`;
}

function writeXmlMessage(socket, xml) {
  if (socket && socket.writable) {
    socket.write(Buffer.from(`${xml}\0`, 'utf8'));
  }
}

function sendXmlSystemMessage(socket, action, roomId, inner = '', extraBodyAttrs = {}) {
  writeXmlMessage(socket, buildSmartFoxXmlMessage('sys', action, roomId, inner, extraBodyAttrs));
}

function sendXmlExtensionMessage(socket, roomId, dataObj = {}) {
  writeXmlMessage(socket, buildSmartFoxXmlMessage('xt', 'xtRes', roomId, serializeDataObjectXml(dataObj)));
}

function sendSocketPolicy(socket) {
  writeXmlMessage(socket, SOCKET_POLICY_XML);
}

function generateRandomKey(length = 16) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789[]{}_\\/';
  let key = '';

  for (let i = 0; i < length; i += 1) {
    key += alphabet[Math.floor(Math.random() * alphabet.length)];
  }

  return key;
}

function parseSmartFoxXmlMessage(xml) {
  const trimmed = String(xml ?? '').trim();
  if (!trimmed) return null;

  if (trimmed === '<policy-file-request/>' || trimmed.includes('<policy-file-request/>')) {
    return { type: 'policy' };
  }

  const msgTag = extractXmlTag(trimmed, 'msg');
  if (!msgTag) return null;

  const bodyTag = extractXmlTag(msgTag.inner, 'body');
  if (!bodyTag) return null;

  return {
    type: 'message',
    transport: msgTag.attrs.t || 'sys',
    action: bodyTag.attrs.action || '',
    roomId: Number.isNaN(Number(bodyTag.attrs.r)) ? -1 : Number(bodyTag.attrs.r),
    bodyAttrs: bodyTag.attrs,
    body: bodyTag.inner,
    raw: trimmed
  };
}

function parseRoomJoinRequest(body) {
  const roomTag = extractXmlTag(body, 'room');
  if (!roomTag) return {};

  return {
    roomId: roomTag.attrs.id ? Number(roomTag.attrs.id) : null,
    password: roomTag.attrs.pwd || '',
    isSpectator: roomTag.attrs.spec === '1',
    dontLeave: roomTag.attrs.leave === '0',
    oldRoom: roomTag.attrs.old ? Number(roomTag.attrs.old) : null
  };
}

function serializeRoomXml(room) {
  const playerCount = Array.isArray(room.players) ? room.players.length : (room.playerCount || 0);
  const attrs = [
    `id='${room.id}'`,
    `priv='0'`,
    `temp='${room.isTemp ? 1 : 0}'`,
    `game='${room.isGame ? 1 : 0}'`,
    `ucnt='${playerCount}'`,
    `lmb='0'`,
    `maxu='${room.maxPlayers}'`,
    `maxs='0'`
  ].join(' ');

  return `<rm ${attrs}><n>${wrapCData(room.name)}</n></rm>`;
}

function serializeRoomListXml(roomList) {
  return `<rmList>${roomList.map(room => serializeRoomXml(room)).join('')}</rmList>`;
}

function serializeRoomUserXml(player, includeExtendedAttrs = false) {
  const attrs = [
    `i='${player.id}'`,
    `m='${player.level >= 10 ? 1 : 0}'`
  ];

  if (includeExtendedAttrs) {
    attrs.push(`s='0'`, `p='0'`);
  }

  return `<u ${attrs.join(' ')}><n>${wrapCData(player.username)}</n>${serializeVarsXml(player.variables || {})}</u>`;
}

function serializeRoomUserListXml(room) {
  const usersXml = room.players.map(player => serializeRoomUserXml(player)).join('');
  return `<uLs r='${room.id}'>${usersXml}</uLs>`;
}

function findSessionByUserIdentifier(identifier) {
  for (const [, session] of sessions) {
    if (session.user.username === identifier || session.user.id === identifier) {
      return session;
    }
  }
  return null;
}

function handleLogin(socket, username, password, params = {}) {
  const normalizedUsername = (username || '').trim() || `guest_${nextUserId}`;
  let user = users.get(normalizedUsername);
  const autoCreate = params.autoCreate !== false;
  const isNewRegistration = params.register === true || (!user && autoCreate);
  
  if (isNewRegistration) {
    const createResult = createUserAccount(normalizedUsername, password, params);
    if (!createResult.success) {
      return createResult;
    }
    user = createResult.user;
  } else {
    const verifyResult = verifyUserCredentials(normalizedUsername, password);
    if (!verifyResult.success) {
      if (!password && user) {
        user = normalizeUserRecord(user);
      } else {
        return verifyResult;
      }
    } else {
      user = verifyResult.user;
    }
    user.userVars = user.userVars || {};
  }
  
  user.lastLogin = new Date().toISOString();
  user = persistUser(user);
  
  const sessionToken = generateSessionToken();
  const session = {
    socket,
    user,
    sessionToken,
    roomId: null,
    odId: user.odId,
    privilegeId: user.level >= 10 ? 2 : 1,
    connectedAt: Date.now()
  };
  
  sessions.set(sessionToken, session);
  socket.sessionToken = sessionToken;
  
  const roomList = Array.from(rooms.values()).map(r => ({
    id: r.id,
    name: r.name,
    name_iw: r.name_iw,
    maxPlayers: r.maxPlayers,
    playerCount: r.players.length,
    isNewbie: r.isNewbie
  }));
  
  return {
    success: true,
    zone: params.zone || DEFAULT_ZONE,
    sessionToken,
    user: {
      id: user.id,
      odId: user.odId,
      username: user.username,
      avatarId: user.avatarId,
      level: user.level,
      experience: user.experience,
      coins: user.coins,
      privilegeId: session.privilegeId
    },
    roomList
  };
}

function handleJoinRoom(session, roomId, params = {}) {
  const room = rooms.get(roomId);
  if (!room) {
    return { success: false, error: 'Room not found' };
  }
  
  if (room.players.length >= room.maxPlayers) {
    return { success: false, error: 'Room is full' };
  }
  
  if (session.roomId) {
    handleLeaveRoom(session);
  }
  
  const player = {
    odId: session.odId,
    id: session.user.id,
    username: session.user.username,
    avatarId: session.user.avatarId,
    level: session.user.level,
    x: 100 + Math.random() * 600,
    y: 100 + Math.random() * 400,
    variables: { ...(session.user.userVars || {}) },
    isSpectator: false,
    isReady: false
  };
  
  room.players.push(player);
  session.roomId = roomId;
  
  const roomData = {
    id: room.id,
    name: room.name,
    name_iw: room.name_iw,
    maxPlayers: room.maxPlayers,
    players: room.players,
    variables: room.variables
  };
  
  broadcastToRoom(roomId, {
    type: 'player_joined',
    roomId,
    player
  }, session.odId);
  
  return {
    success: true,
    room: roomData
  };
}

function handleLeaveRoom(session) {
  if (!session.roomId) return { success: true };
  
  const room = rooms.get(session.roomId);
  if (room) {
    room.players = room.players.filter(p => p.odId !== session.odId);
    broadcastToRoom(session.roomId, {
      type: 'player_left',
      roomId: session.roomId,
      id: session.user.id,
      odId: session.odId,
      username: session.user.username
    }, session.odId);
  }
  
  session.roomId = null;
  
  return { success: true };
}

function handlePublicMessage(session, message, params = {}) {
  if (!session.roomId) {
    return { success: false, error: 'Not in a room' };
  }
  
  message = (message || '').substring(0, 500);
  
  broadcastToRoom(session.roomId, {
    type: 'chat_message',
    sender: {
      id: session.user.id,
      odId: session.odId,
      username: session.user.username,
      avatarId: session.user.avatarId,
      level: session.user.level
    },
    message,
    timestamp: Date.now()
  });
  
  return { success: true };
}

function handlePrivateMessage(session, targetUsername, message, params = {}) {
  message = (message || '').substring(0, 500);

  const numericTarget = Number(targetUsername);
  const targetIdentifier = Number.isNaN(numericTarget) ? targetUsername : numericTarget;
  const targetSession = findSessionByUserIdentifier(targetIdentifier);
  
  if (!targetSession) {
    return { success: false, error: 'User not found or offline' };
  }
  
  const msgData = {
    type: 'private_message',
    roomId: session.roomId || -1,
    sender: {
      id: session.user.id,
      odId: session.odId,
      username: session.user.username,
      avatarId: session.user.avatarId
    },
    message,
    timestamp: Date.now()
  };
  
  if (targetSession.socket && targetSession.socket.writable) {
    sendToSocket(targetSession.socket, msgData);
  }
  
  return { success: true };
}

function handleSetUserVariables(session, variables) {
  if (!session.user) return { success: false };

  session.user.userVars = session.user.userVars || {};
  for (const [key, value] of Object.entries(variables)) {
    if (value === null || value === undefined) {
      delete session.user.userVars[key];
      delete session.user[key];
    } else {
      session.user.userVars[key] = value;
      session.user[key] = value;
    }
  }
  
  if (session.roomId) {
    const room = rooms.get(session.roomId);
    if (room) {
      const player = room.players.find(p => p.odId === session.odId);
      if (player) {
        player.variables = player.variables || {};
        for (const [key, value] of Object.entries(variables)) {
          if (value === null || value === undefined) {
            delete player.variables[key];
            delete player[key];
          } else {
            player.variables[key] = value;
            player[key] = value;
          }
        }
      }
    }
    broadcastToRoom(session.roomId, {
      type: 'user_variables_update',
      roomId: session.roomId,
      id: session.user.id,
      odId: session.odId,
      variables
    }, session.odId);
  }
  persistUser(session.user);

  return { success: true };
}

function handleSetRoomVariables(session, variables) {
  if (!session.roomId) return { success: false };
  
  const room = rooms.get(session.roomId);
  if (!room) return { success: false };
  
  for (const [key, value] of Object.entries(variables)) {
    if (value === null || value === undefined) {
      delete room.variables[key];
    } else {
      room.variables[key] = value;
    }
  }
  
  broadcastToRoom(session.roomId, {
    type: 'room_variables_update',
    roomId: session.roomId,
    variables
  });
  
  return { success: true };
}

function handleExtension(session, extId, cmd, params = {}) {
  let response = { success: false };
  
  switch (extId) {
    case 'LoginExtension':
      response = handleLoginExtension(session, cmd, params);
      break;
    case 'MessagingExtension':
      response = handleMessagingExtension(session, cmd, params);
      break;
    case 'StaticDataExtension':
      response = handleStaticDataExtension(session, cmd, params);
      break;
    case 'GetUserVarsExtension':
      response = handleGetUserVarsExtension(session, cmd, params);
      break;
    case 'SetSkinExtension':
    case 'SetImageExtension':
    case 'SetMoodExtension':
    case 'UserVarsChangeExtension':
      response = handleAvatarStateExtension(session, extId, cmd, params);
      break;
    case 'PingExtension':
      response = handlePingExtension(session, cmd, params);
      break;
    case 'EkolokoExtension':
      response = handleEkolokoExtension(session, cmd, params);
      break;
    default:
      response = handleGenericExtension(session, extId, cmd, params);
  }
  
  return response;
}

function handleLoginExtension(session, cmd, params = {}) {
  const command = String(cmd || 'LOGIN').toUpperCase();
  const responseCommand = command.includes('LOGIN') ? 'S_LOGIN_OK' : (cmd || 'LOGIN_OK');

  return {
    success: true,
    _cmd: responseCommand,
    V_SFS_UID: session.user.id,
    V_USER_NAME: session.user.username,
    V_FIRST_LOGIN: false,
    V_IS_PREMIUM: false,
    V_PREMIUM_DAYS_LEFT: 0,
    V_EMAIL: session.user.email || '',
    V_ACTIVATED: true
  };
}

function handleMessagingExtension(session, cmd, params = {}) {
  if (/chat/i.test(cmd || '')) {
    return {
      success: true,
      _cmd: 'S_CHAT_OPEN',
      V_MESSAGE: params.message || ''
    };
  }

  return {
    success: true,
    _cmd: cmd || 'S_PUBLIC_MESSAGE',
    roomId: session.roomId || -1
  };
}

function handleStaticDataExtension(session, cmd, params = {}) {
  const roomSummaries = Array.from(rooms.values()).map(room => ({
    id: room.id,
    name: room.name,
    maxPlayers: room.maxPlayers,
    playerCount: room.players.length
  }));

  if (/room/i.test(cmd || '')) {
    return {
      success: true,
      _cmd: 'S_ROOMS_DATA',
      rooms: roomSummaries
    };
  }

  if (/game/i.test(cmd || '')) {
    return {
      success: true,
      _cmd: 'S_GAMES_DATA',
      games: []
    };
  }

  if (/npc/i.test(cmd || '')) {
    return {
      success: true,
      _cmd: 'S_NPCS_DATA',
      npcs: []
    };
  }

  if (/store/i.test(cmd || '')) {
    return {
      success: true,
      _cmd: 'S_STORES_DATA',
      stores: []
    };
  }

  return {
    success: true,
    _cmd: 'S_STATIC_DATA',
    rooms: roomSummaries,
    items: [],
    games: [],
    npcs: []
  };
}

function handleGetUserVarsExtension(session, cmd, params = {}) {
  return {
    success: true,
    _cmd: cmd || 'GetUserVarsExtension',
    userId: session.user.id,
    variables: { ...(session.user.userVars || {}) }
  };
}

function handleAvatarStateExtension(session, extId, cmd, params = {}) {
  const variables = { ...params };
  delete variables.cmd;
  delete variables.name;

  if (extId === 'SetSkinExtension' && params.skin !== undefined) {
    variables.skin = params.skin;
  }
  if (extId === 'SetImageExtension' && params.image !== undefined) {
    variables.image = params.image;
  }
  if (extId === 'SetMoodExtension' && params.mood !== undefined) {
    variables.mood = params.mood;
  }

  handleSetUserVariables(session, variables);

  return {
    success: true,
    _cmd: cmd || extId,
    variables
  };
}

function handlePingExtension(session, cmd, params = {}) {
  return {
    success: true,
    _cmd: cmd || 'PING',
    serverTime: Date.now(),
    roomId: session.roomId || -1
  };
}

function handleGenericExtension(session, extId, cmd, params = {}) {
  return {
    success: true,
    _cmd: cmd || extId || 'OK',
    extension: extId,
    roomId: session.roomId || -1,
    params
  };
}

function handleEkolokoExtension(session, cmd, params = {}) {
  switch (cmd) {
    case 'getInventory':
      return {
        success: true,
        items: session.user.items || [],
        coins: session.user.coins
      };
    
    case 'useItem': {
      const itemId = params.itemId;
      const items = session.user.items || [];
      const itemIndex = items.findIndex(i => i.id === itemId);
      
      if (itemIndex === -1) {
        return { success: false, error: 'Item not found' };
      }
      
      const item = items[itemIndex];
      let result = { used: true, item };
      
      switch (item.type) {
        case 'coin':
        case 'coins': {
          const coinValue = item.value || 10;
          session.user.coins += coinValue;
          result.reward = { type: 'coins', amount: coinValue };
          break;
        }
        case 'experience':
        case 'exp': {
          const expValue = item.value || 50;
          session.user.experience += expValue;
          result.reward = { type: 'experience', amount: expValue };
          break;
        }
      }
      
      items.splice(itemIndex, 1);
      persistUser(session.user);
      return result;
    }
    
    case 'sendItem': {
      const { targetUsername, itemId } = params;
      const fromItems = session.user.items || [];
      const idx = fromItems.findIndex(i => i.id === itemId);
      
      if (idx === -1) {
        return { success: false, error: 'Item not found' };
      }
      
      const sentItem = fromItems.splice(idx, 1)[0];
      
      let targetUser = null;
      for (const [, s] of sessions) {
        if (s.user.username === targetUsername) {
          targetUser = s.user;
          if (!targetUser.items) targetUser.items = [];
          targetUser.items.push(sentItem);
          persistUser(targetUser);
          sendToSocket(s.socket, {
            type: 'item_received',
            fromUsername: session.user.username,
            item: sentItem
          });
          break;
        }
      }
      
      if (!targetUser) {
        const dbUser = users.get(targetUsername);
        if (dbUser) {
          if (!dbUser.items) dbUser.items = [];
          dbUser.items.push(sentItem);
          persistUser(dbUser);
        }
      }
      persistUser(session.user);
      return { success: true, item: sentItem };
    }
    
    case 'buyItem': {
      const { price } = params;
      if (session.user.coins < price) {
        return { success: false, error: 'Not enough coins' };
      }
      
      const newItem = {
        id: uuidv4(),
        type: 'coin',
        value: 10,
        name: 'Coin Pack'
      };
      
      session.user.coins -= price;
      session.user.items.push(newItem);
      persistUser(session.user);
      return { success: true, item: newItem, newCoins: session.user.coins };
    }

    case 'getProfile': {
      const target = params.username || session.user.username;
      const profileUser = users.get(target);
      if (!profileUser) {
        return { success: false, error: 'User not found' };
      }
      return {
        success: true,
        user: {
          username: profileUser.username,
          avatarId: profileUser.avatarId,
          level: profileUser.level,
          experience: profileUser.experience,
          coins: profileUser.coins,
          createdAt: profileUser.createdAt
        }
      };
    }
    
    case 'addFriend': {
      const friendName = params.username;
      if (!session.user.friends) session.user.friends = [];
      if (!session.user.friends.includes(friendName)) {
        session.user.friends.push(friendName);
      }
      persistUser(session.user);
      return { success: true };
    }

    case 'getFriends': {
      const online = [];
      const offline = [];
      for (const friend of (session.user.friends || [])) {
        const friendUser = users.get(friend);
        if (friendUser) {
          let isOnline = false;
          for (const [, s] of sessions) {
            if (s.user.username === friend) {
              online.push({ username: friend, level: friendUser.level, roomId: s.roomId });
              isOnline = true;
              break;
            }
          }
          if (!isOnline) {
            offline.push({ username: friend, level: friendUser.level });
          }
        }
      }
      return { success: true, online, offline };
    }

    case 'getRoomPlayers': {
      if (!session.roomId) {
        return { success: false, error: 'Not in a room' };
      }
      const currentRoom = rooms.get(session.roomId);
      return { success: true, players: currentRoom.players };
    }
    
    default:
      return { success: false, error: 'Unknown command: ' + cmd };
  }
}

function handleGetRoomList(session) {
  return {
    success: true,
    rooms: Array.from(rooms.values()).map(r => ({
      id: r.id,
      name: r.name,
      name_iw: r.name_iw,
      maxPlayers: r.maxPlayers,
      playerCount: r.players.length,
      isNewbie: r.isNewbie
    }))
  };
}

function handleFindUsers(session, name, maxResults = 10) {
  const results = [];
  const searchName = (name || '').toLowerCase();
  
  for (const [username, user] of users) {
    if (username.toLowerCase().includes(searchName)) {
      let isOnline = false;
      let currentRoom = null;
      for (const [, s] of sessions) {
        if (s.user.username === username) {
          isOnline = true;
          currentRoom = s.roomId;
          break;
        }
      }
      results.push({
        username,
        level: user.level,
        online: isOnline,
        roomId: currentRoom
      });
      if (results.length >= maxResults) break;
    }
  }
  
  return { success: true, results };
}

function broadcastToRoom(roomId, message, excludeOdId = null) {
  for (const [, session] of sessions) {
    if (session.roomId === roomId && session.odId !== excludeOdId) {
      if (session.socket && session.socket.writable) {
        sendToSocket(session.socket, message);
      }
    }
  }
}

function sendToSocket(socket, data) {
  if (!socket || !socket.writable) {
    return;
  }

  if (socket.protocolMode === 'xml') {
    switch (data.type) {
      case 'handshake':
        sendXmlSystemMessage(socket, data.success === false ? 'apiKO' : 'apiOK', 0);
        return;

      case 'login_response':
        if (data.success) {
          sendXmlSystemMessage(
            socket,
            'logOK',
            0,
            `<login n='${escapeXml(data.user.username)}' id='${data.user.id}' mod='${data.user.privilegeId > 1 ? 1 : 0}'/>`
          );
        } else {
          sendXmlSystemMessage(socket, 'logKO', 0, `<error msg='${escapeXml(data.error || 'Login failed')}' />`);
        }
        return;

      case 'join_room_response':
        if (data.success && data.room) {
          sendXmlSystemMessage(
            socket,
            'joinOK',
            data.room.id,
            `<pid id='0'/>${serializeVarsXml(data.room.variables || {})}${serializeRoomUserListXml(data.room)}`
          );
        } else {
          sendXmlSystemMessage(socket, 'joinKO', 0, `<error msg='${escapeXml(data.error || 'Join failed')}' />`);
        }
        return;

      case 'room_list_response':
        sendXmlSystemMessage(socket, 'rmList', 0, serializeRoomListXml(data.rooms || []));
        return;

      case 'player_joined': {
        const room = rooms.get(socket.sessionToken ? sessions.get(socket.sessionToken)?.roomId : data.roomId);
        sendXmlSystemMessage(
          socket,
          'uER',
          room ? room.id : (data.roomId || -1),
          serializeRoomUserXml(data.player, true)
        );
        if (room) {
          sendXmlSystemMessage(socket, 'uCount', room.id, '', { u: room.players.length });
        }
        return;
      }

      case 'player_left': {
        const room = rooms.get(socket.sessionToken ? sessions.get(socket.sessionToken)?.roomId : data.roomId);
        const roomId = room ? room.id : (data.roomId || -1);
        sendXmlSystemMessage(socket, 'userGone', roomId, `<user id='${data.id || ''}' />`);
        if (room) {
          sendXmlSystemMessage(socket, 'uCount', room.id, '', { u: room.players.length });
        }
        return;
      }

      case 'chat_message':
        sendXmlSystemMessage(
          socket,
          'pubMsg',
          sessions.get(socket.sessionToken)?.roomId || -1,
          `<user id='${data.sender.id}' /><txt>${wrapCData(data.message)}</txt>`
        );
        return;

      case 'private_message':
        sendXmlSystemMessage(
          socket,
          'prvMsg',
          data.roomId || -1,
          `<user id='${data.sender.id}' /><txt>${wrapCData(data.message)}</txt>`
        );
        return;

      case 'user_variables_update': {
        sendXmlSystemMessage(
          socket,
          'uVarsUpdate',
          data.roomId || -1,
          `<user id='${data.id || ''}' />${serializeVarsXml(data.variables)}`
        );
        return;
      }

      case 'room_variables_update':
        sendXmlSystemMessage(socket, 'rVarsUpdate', data.roomId || -1, serializeVarsXml(data.variables));
        return;

      case 'extension_response':
        sendXmlExtensionMessage(socket, data.roomId || sessions.get(socket.sessionToken)?.roomId || -1, data.dataObj || data);
        return;

      case 'logout_response':
        sendXmlSystemMessage(socket, 'logout', 0);
        return;

      default:
        sendXmlExtensionMessage(socket, data.roomId || sessions.get(socket.sessionToken)?.roomId || -1, {
          _cmd: data.type || 'server_message',
          ...data
        });
        return;
    }
  }

  const message = encodeSFSMessage('server_message', data);
  socket.write(message);
}

function handleBinaryCommand(socket, cmd, params = {}) {
  let session = sessions.get(socket.sessionToken);
  let response;

  switch (cmd) {
    case 'handshake':
      response = {
        success: true,
        sessionToken: socket.sessionToken || generateSessionToken(),
        version: SFS_SERVER_VERSION,
        serverTime: Date.now()
      };
      sendToSocket(socket, { type: 'handshake', ...response });
      return;

    case 'login': {
      const loginResult = handleLogin(socket, params.username, params.password, params);
      if (loginResult.success) {
        socket.sessionToken = loginResult.sessionToken;
      }
      sendToSocket(socket, { type: 'login_response', ...loginResult });
      return;
    }

    case 'join_room':
      if (!session) {
        sendToSocket(socket, { type: 'error', error: 'Not logged in' });
        return;
      }
      response = handleJoinRoom(session, params.roomId, params);
      sendToSocket(socket, { type: 'join_room_response', ...response });
      return;

    case 'leave_room':
      if (!session) return;
      response = handleLeaveRoom(session);
      sendToSocket(socket, { type: 'leave_room_response', ...response });
      return;

    case 'public_message':
      if (!session) return;
      response = handlePublicMessage(session, params.message, params);
      sendToSocket(socket, { type: 'public_message_response', ...response });
      return;

    case 'private_message':
      if (!session) return;
      response = handlePrivateMessage(session, params.target, params.message, params);
      sendToSocket(socket, { type: 'private_message_response', ...response });
      return;

    case 'get_room_list':
      if (!session) return;
      response = handleGetRoomList(session);
      sendToSocket(socket, { type: 'room_list_response', ...response });
      return;

    case 'set_user_variables':
      if (!session) return;
      response = handleSetUserVariables(session, params.variables);
      sendToSocket(socket, { type: 'set_user_variables_response', ...response });
      return;

    case 'set_room_variables':
      if (!session) return;
      response = handleSetRoomVariables(session, params.variables);
      sendToSocket(socket, { type: 'set_room_variables_response', ...response });
      return;

    case 'extension':
      if (!session) return;
      response = handleExtension(session, params.extId, params.cmd, params.params);
      sendToSocket(socket, {
        type: 'extension_response',
        roomId: session.roomId || -1,
        dataObj: response
      });
      return;

    case 'find_users':
      if (!session) return;
      response = handleFindUsers(session, params.name, params.maxResults);
      sendToSocket(socket, { type: 'find_users_response', ...response });
      return;

    case 'logout':
      if (session) {
        handleLeaveRoom(session);
        sessions.delete(socket.sessionToken);
      }
      sendToSocket(socket, { type: 'logout_response', success: true });
      return;

    default:
      console.log('Unknown command:', cmd);
      sendToSocket(socket, { type: 'error', error: 'Unknown command: ' + cmd });
  }
}

function handleXmlCommand(socket, message) {
  if (message.type === 'policy') {
    socket.protocolMode = 'xml';
    sendSocketPolicy(socket);
    return;
  }

  let session = sessions.get(socket.sessionToken);

  if (message.transport === 'xt' && message.action === 'xtReq') {
    if (!session) {
      sendXmlExtensionMessage(socket, message.roomId, { _cmd: 'ERROR', error: 'Not logged in' });
      return;
    }

    const requestData = parseDataObjectXml(message.body);
    const extId = requestData.name || requestData.extName || requestData.xtName || requestData.extension || 'EkolokoExtension';
    const cmd = requestData.cmd || requestData._cmd || requestData.action || 'UNKNOWN';
    const params = requestData.param || requestData.params || requestData;
    delete params.name;
    delete params.extName;
    delete params.xtName;
    delete params.extension;
    delete params.cmd;
    delete params._cmd;
    delete params.action;

    const response = handleExtension(session, extId, cmd, params);
    sendToSocket(socket, {
      type: 'extension_response',
      roomId: message.roomId || session.roomId || -1,
      dataObj: response
    });
    return;
  }

  switch (message.action) {
    case 'verChk':
      socket.protocolMode = 'xml';
      sendToSocket(socket, { type: 'handshake', success: true });
      return;

    case 'rndK':
      socket.protocolMode = 'xml';
      socket.randomKey = generateRandomKey();
      sendXmlSystemMessage(socket, 'rndK', -1, `<k>${escapeXml(socket.randomKey)}</k>`);
      return;

    case 'login': {
      socket.protocolMode = 'xml';
      const loginTag = extractXmlTag(message.body, 'login');
      const zone = loginTag?.attrs.z || DEFAULT_ZONE;
      const nick = extractXmlTagText(loginTag?.inner || '', 'nick');
      const pword = extractXmlTagText(loginTag?.inner || '', 'pword');
      const loginResult = handleLogin(socket, nick, pword, {
        zone,
        autoCreate: true
      });
      if (loginResult.success) {
        socket.sessionToken = loginResult.sessionToken;
      }
      sendToSocket(socket, { type: 'login_response', ...loginResult });
      return;
    }

    case 'getRmList':
      if (!session) return;
      sendToSocket(socket, { type: 'room_list_response', ...handleGetRoomList(session) });
      return;

    case 'autoJoin':
      if (!session) return;
      sendToSocket(socket, {
        type: 'join_room_response',
        ...handleJoinRoom(session, Array.from(rooms.keys())[0])
      });
      return;

    case 'joinRoom': {
      if (!session) {
        sendXmlSystemMessage(socket, 'joinKO', 0, `<error msg='${escapeXml('Not logged in')}' />`);
        return;
      }
      const joinParams = parseRoomJoinRequest(message.body);
      const joinResult = handleJoinRoom(session, joinParams.roomId, joinParams);
      sendToSocket(socket, { type: 'join_room_response', ...joinResult });
      return;
    }

    case 'leaveRoom':
      if (!session) return;
      handleLeaveRoom(session);
      sendToSocket(socket, { type: 'logout_response', success: true });
      return;

    case 'pubMsg':
      if (!session) return;
      handlePublicMessage(session, extractXmlTagText(message.body, 'txt'));
      return;

    case 'prvMsg': {
      if (!session) return;
      const txtTag = extractXmlTag(message.body, 'txt');
      const recipient = txtTag?.attrs.rcp ? Number(txtTag.attrs.rcp) || txtTag.attrs.rcp : '';
      handlePrivateMessage(session, recipient, extractXmlTagText(message.body, 'txt'));
      return;
    }

    case 'setUvars':
      if (!session) return;
      handleSetUserVariables(session, parseVarsXml(message.body));
      return;

    case 'setRvars':
      if (!session) return;
      handleSetRoomVariables(session, parseVarsXml(message.body));
      return;

    case 'logout':
      if (session) {
        handleLeaveRoom(session);
        sessions.delete(socket.sessionToken);
      }
      sendToSocket(socket, { type: 'logout_response', success: true });
      return;

    default:
      console.log('Unknown SmartFox XML action:', message.action);
  }
}

function processBinaryBuffer(socket, data) {
  socket.packetBuffer = Buffer.concat([socket.packetBuffer, data]);
  const { messages, remaining } = extractSFSMessages(socket.packetBuffer);
  socket.packetBuffer = remaining;

  for (const message of messages) {
    handleBinaryCommand(socket, message.cmd, message.data || {});
  }
}

function processXmlBuffer(socket, data) {
  socket.xmlBuffer += data.toString('utf8');
  const parts = socket.xmlBuffer.split('\u0000');
  socket.xmlBuffer = parts.pop() || '';

  for (const part of parts) {
    const message = parseSmartFoxXmlMessage(part);
    if (message) {
      handleXmlCommand(socket, message);
    }
  }
}

const tcpServer = net.createServer((socket) => {
  console.log('New TCP connection from:', socket.remoteAddress);
  socket.packetBuffer = Buffer.alloc(0);
  socket.xmlBuffer = '';
  socket.protocolMode = null;
  
  socket.on('data', (data) => {
    try {
      if (socket.protocolMode === 'xml') {
        processXmlBuffer(socket, data);
        return;
      }

      if (socket.protocolMode === 'binary') {
        processBinaryBuffer(socket, data);
        return;
      }

      const firstByte = data[0];
      const firstChar = data.toString('utf8', 0, Math.min(data.length, 32)).trimStart();

      if (firstByte === 0x5A) {
        socket.protocolMode = 'binary';
        processBinaryBuffer(socket, data);
        return;
      }

      if (firstChar.startsWith('<')) {
        socket.protocolMode = 'xml';
        processXmlBuffer(socket, data);
        return;
      }

      console.warn('Unknown socket protocol, defaulting to binary');
      socket.protocolMode = 'binary';
      processBinaryBuffer(socket, data);
    } catch (err) {
      console.error('Socket data handling error:', err);
    }
  });
  
  socket.on('close', () => {
    if (socket.sessionToken) {
      const session = sessions.get(socket.sessionToken);
      if (session) {
        handleLeaveRoom(session);
        sessions.delete(socket.sessionToken);
      }
    }
    console.log('Connection closed:', socket.remoteAddress);
  });
  
  socket.on('error', (err) => {
    console.error('Socket error:', err);
  });
});

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.swf': 'application/x-shockwave-flash',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.dat': 'application/octet-stream'
};

const TRANSPARENT_GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');

function getMimeType(filePath) {
  return MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function sendText(res, statusCode, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(statusCode, { 'Content-Type': contentType });
  res.end(text);
}

function serveBinary(res, statusCode, buffer, contentType) {
  res.writeHead(statusCode, { 'Content-Type': contentType });
  res.end(buffer);
}

function buildLocalSfsServersXml() {
  const channelsXml = CHANNELS.map((channel) => {
    const attrs = [
      `fr="${escapeXml(channel.name_fr)}"`,
      `en="${escapeXml(channel.name)}"`,
      `iw="${escapeXml(channel.name_iw)}"`,
      `state="on"`,
      `isNewbie="${channel.isNewbie ? 'yes' : 'no'}"`
    ].join(' ');

    return `      <channel ${attrs}>${channel.id}</channel>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="utf-8" ?>
<data>
  <servers>
    <server>
      <ip>127.0.0.1</ip>
      <port>${TCP_PORT}</port>
      <bb_ip>127.0.0.1</bb_ip>
      <bb_port>${HTTP_PORT}</bb_port>
      <channels>
${channelsXml}
      </channels>
    </server>
  </servers>
  <thresholds>
    <th>20</th>
    <th>40</th>
    <th>60</th>
    <th>170</th>
    <th>170</th>
  </thresholds>
</data>`;
}

function buildLocalUrlsGeneralXml() {
  return `<general>
  <protocol_http>http</protocol_http>
  <static_data_port_http>${HTTP_PORT}</static_data_port_http>
  <dynamic_data_port_http>${HTTP_PORT}</dynamic_data_port_http>
  <facebook_data_port_http>${HTTP_PORT}</facebook_data_port_http>
  <protocol_https>http</protocol_https>
  <static_data_port_https>${HTTP_PORT}</static_data_port_https>
  <dynamic_data_port_https>${HTTP_PORT}</dynamic_data_port_https>
  <facebook_data_port_https>${HTTP_PORT}</facebook_data_port_https>
  <static_data_ip>127.0.0.1</static_data_ip>
  <dynamic_data_ip>127.0.0.1</dynamic_data_ip>
  <facebook_data_ip>127.0.0.1</facebook_data_ip>
  <app_ekoloko>ekoloko</app_ekoloko>
  <app_web>ekoloko-web</app_web>
  <app_i18n>ekoloko-i18n</app_i18n>
  <app_json>ekoloko-json</app_json>
  <app_facebook>facebook</app_facebook>
  <languages allowLanguageChange="yes">
    <language id="en" default="no"/>
    <language id="iw" default="yes"/>
    <language id="fr" default="no"/>
  </languages>
</general>`;
}

function buildLocalUrlsXml() {
  return `<?xml version="1.0" encoding="utf-8" ?>
<urls>
  <register><protocol>protocol_http</protocol><app>app_ekoloko</app><page>./login.html?register=1&amp;language=</page></register>
  <registration><protocol>protocol_http</protocol><app>app_web</app><page>register.action</page></registration>
  <relogin><protocol>protocol_http</protocol><app>app_ekoloko</app><page>login.html</page></relogin>
  <i18n><protocol>protocol_http</protocol><app>app_i18n</app><page></page></i18n>
  <contacts><protocol>protocol_http</protocol><app>app_web</app><page>contacts</page></contacts>
  <login><protocol>protocol_http</protocol><app>app_web</app><page>login.action</page></login>
  <captcha><protocol>protocol_http</protocol><app>app_web</app><page>captcha</page></captcha>
  <captcha5><protocol>protocol_http</protocol><app>app_web</app><page>captcha</page></captcha5>
  <captcha3><protocol>protocol_http</protocol><app>app_web</app><page>captcha3</page></captcha3>
  <support><protocol>protocol_http</protocol><app>app_web</app><page>cssupport.action</page></support>
  <user_details><protocol>protocol_http</protocol><app>app_web</app><page>getData.action</page></user_details>
  <invite_a_friend><protocol>protocol_http</protocol><app>app_web</app><page>inviteFriend.action</page></invite_a_friend>
  <print_avatar><protocol>protocol_http</protocol><app>app_ekoloko</app><page>printme.html</page></print_avatar>
  <forgot_password><protocol>protocol_http</protocol><app>app_web</app><page>forgotPassword.action</page></forgot_password>
  <cahnge_password><protocol>protocol_http</protocol><app>app_web</app><page>changePassword.action</page></cahnge_password>
  <getaccountdetails><protocol>protocol_http</protocol><app>app_web</app><page>getDetails.action</page></getaccountdetails>
  <updateaccountdetails><protocol>protocol_http</protocol><app>app_web</app><page>changeDetails.action</page></updateaccountdetails>
  <purchaserequest><protocol>protocol_http</protocol><app>app_web</app><page>purchaseRequest.action</page></purchaserequest>
  <cardbalance><protocol>protocol_http</protocol><app>app_web</app><page>cardBalance.action</page></cardbalance>
  <cardredeem><protocol>protocol_http</protocol><app>app_web</app><page>redeemCard.action</page></cardredeem>
  <promocard><protocol>protocol_http</protocol><app>app_web</app><page>promoCard.action</page></promocard>
  <link_me><protocol>protocol_http</protocol><app>app_web</app><page>sendLink.action</page></link_me>
  <accountactivation><protocol>protocol_http</protocol><app>app_web</app><page>activateAccount.action</page></accountactivation>
  <contactus911><protocol>protocol_http</protocol><app>app_web</app><page>contactUs911.action</page></contactus911>
  <contactuspioneer><protocol>protocol_http</protocol><app>app_web</app><page>contactUsPioneer.action</page></contactuspioneer>
  <contactusgeneral><protocol>protocol_http</protocol><app>app_web</app><page>contactUsGeneral.action</page></contactusgeneral>
  <resetactivationkey><protocol>protocol_http</protocol><app>app_web</app><page>changeConfirmEmail.action</page></resetactivationkey>
  <rangerapplication><protocol>protocol_http</protocol><app>app_web</app><page>rangerApplication.action</page></rangerapplication>
  <usernamevalidation><protocol>protocol_http</protocol><app>app_web</app><page>validateUsername.action</page></usernamevalidation>
  <deleteaccount><protocol>protocol_http</protocol><app>app_web</app><page>deleteAccountRequest.action</page></deleteaccount>
  <deleteaccountconfirmation><protocol>protocol_http</protocol><app>app_web</app><page>deleteAccountConfirmation.action</page></deleteaccountconfirmation>
  <removeemail><protocol>protocol_http</protocol><app>app_web</app><page>removeFromEmailList.action</page></removeemail>
</urls>`;
}

function parseUrlEncoded(bodyText = '') {
  const params = new URLSearchParams(bodyText);
  return Object.fromEntries(params.entries());
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];

    req.on('data', (chunk) => {
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    req.on('error', reject);
  });
}

function parseRequestPayload(req, rawBody) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  const bodyText = rawBody.toString('utf8');

  if (!bodyText.trim()) {
    return {};
  }

  if (contentType.includes('application/json')) {
    return JSON.parse(bodyText);
  }

  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('text/plain')) {
    return parseUrlEncoded(bodyText);
  }

  return parseUrlEncoded(bodyText);
}

function sanitizeUsername(username) {
  return String(username || '').trim().replace(/[^\w.-]/g, '').slice(0, 24);
}

function pickCredentials(payload) {
  return {
    username: sanitizeUsername(payload.username || payload.userName || payload.nick || payload.login || payload.name),
    password: String(payload.password || payload.pass || payload.pword || payload.pwd || '').trim(),
    email: String(payload.email || payload.mail || '').trim()
  };
}

function buildUserDetails(user) {
  return {
    id: user.id,
    username: user.username,
    avatarId: user.avatarId,
    level: user.level,
    experience: user.experience,
    coins: user.coins,
    email: user.email || '',
    firstLogin: false,
    activated: true,
    premium: false,
    userVars: user.userVars || {}
  };
}

function validateRegistrationInput({ username, password, email }) {
  if (!username || username.length < 3) {
    return 'username_bad_digit_count';
  }

  if (!password || password.length < 3) {
    return 'bad_user_pass';
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'bad_email';
  }

  if (users.has(username)) {
    return 'already_active';
  }

  return null;
}

function resolvePlayFile(pathname) {
  const decodedPath = decodeURIComponent(pathname);
  const cleanPath = decodedPath === '/' ? '/index.html' : decodedPath;
  const absolutePath = path.normalize(path.join(PLAY_ROOT, cleanPath));

  if (!absolutePath.startsWith(PLAY_ROOT)) {
    return null;
  }

  if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
    return absolutePath;
  }

  if (!path.extname(absolutePath)) {
    const swfPath = `${absolutePath}.swf`;
    if (fs.existsSync(swfPath) && fs.statSync(swfPath).isFile()) {
      return swfPath;
    }
  }

  if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isDirectory()) {
    const indexPath = path.join(absolutePath, 'index.html');
    if (fs.existsSync(indexPath)) {
      return indexPath;
    }
  }

  return null;
}

function serveFile(res, filePath) {
  res.writeHead(200, { 'Content-Type': getMimeType(filePath) });
  fs.createReadStream(filePath).pipe(res);
}

const httpServer = http.createServer(async (req, res) => {
  const requestUrl = new URL(req.url, `http://127.0.0.1:${HTTP_PORT}`);
  const url = requestUrl.pathname;
  try {
    if (url === '/') {
      res.writeHead(302, { Location: '/ekoloko/register.html?language=iw' });
      res.end();
      return;
    }

    if (url === '/ekoloko/conf/sfs_servers.xml') {
      sendText(res, 200, buildLocalSfsServersXml(), 'application/xml; charset=utf-8');
      return;
    }

    if (url === '/ekoloko/conf/urls_general.xml') {
      sendText(res, 200, buildLocalUrlsGeneralXml(), 'application/xml; charset=utf-8');
      return;
    }

    if (url === '/ekoloko/conf/urls.xml') {
      sendText(res, 200, buildLocalUrlsXml(), 'application/xml; charset=utf-8');
      return;
    }

    if (url.startsWith('/ekoloko-web/')) {
      const payload = {
        ...Object.fromEntries(requestUrl.searchParams.entries()),
        ...(req.method === 'POST' ? parseRequestPayload(req, await readRequestBody(req)) : {})
      };
      const credentials = pickCredentials(payload);
      const action = path.basename(url);

      if (action === 'captcha' || action === 'captcha3') {
        serveBinary(res, 200, TRANSPARENT_GIF, 'image/gif');
        return;
      }

      if (action === 'login.action') {
        const result = verifyUserCredentials(credentials.username, credentials.password);
        sendJson(res, 200, [result.success ? 'login_ok' : 'bad_user_pass']);
        return;
      }

      if (action === 'register.action') {
        const validationError = validateRegistrationInput(credentials);
        if (validationError) {
          sendJson(res, 200, ['incorrect_authentication', validationError]);
          return;
        }

        const result = createUserAccount(credentials.username, credentials.password, { email: credentials.email });
        sendJson(res, 200, result.success ? ['change_ok'] : ['incorrect_authentication', result.error || 'unknown_error']);
        return;
      }

      if (action === 'validateUsername.action') {
        const validationError = validateRegistrationInput({ username: credentials.username, password: 'xxx', email: '' });
        sendJson(res, 200, [validationError === 'already_active' ? 'already_active' : (validationError ? validationError : 'ok')]);
        return;
      }

      if (action === 'getData.action') {
        const username = sanitizeUsername(payload.username || payload.userName || payload.nick || '');
        const user = users.get(username);
        if (!user) {
          sendJson(res, 404, { error: 'User not found' });
          return;
        }

        sendJson(res, 200, buildUserDetails(user));
        return;
      }

      sendJson(res, 200, ['ok']);
      return;
    }

  if (url === '/crossdomain.xml') {
    res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8' });
    res.end(SOCKET_POLICY_XML);
    return;
  }
  
  if (url === '/api/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Array.from(rooms.values()).map(r => ({
      id: r.id,
      name: r.name,
      name_iw: r.name_iw,
      playerCount: r.players.length,
      maxPlayers: r.maxPlayers
    }))));
    return;
  }
  
  if (url.startsWith('/api/user/')) {
    const username = decodeURIComponent(url.split('/api/user/')[1]);
    const user = users.get(username);
    if (user) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        username: user.username,
        avatarId: user.avatarId,
        level: user.level,
        coins: user.coins
      }));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'User not found' }));
    }
    return;
  }
  
    const staticFile = resolvePlayFile(url);
    if (staticFile) {
      serveFile(res, staticFile);
      return;
    }

    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`Ekoloko SmartFoxServer Compatible\nVersion ${SFS_SERVER_VERSION}`);
  } catch (error) {
    console.error('HTTP error:', error);
    sendJson(res, 500, { error: 'Internal server error' });
  }
});

createUserStore(DB_PATH).then((store) => {
  userStore = store;
  loadPersistedUsers();

  tcpServer.listen(TCP_PORT, () => {
  console.log(`╔═══════════════════════════════════════════════════════╗`);
  console.log(`║       EKOLOKO SMARTFOX SERVER v1.0                    ║`);
  console.log(`╠═══════════════════════════════════════════════════════╣`);
  console.log(`║  TCP Port:    ${TCP_PORT} (SmartFox Protocol)             ║`);
  console.log(`║  HTTP Port:   ${HTTP_PORT} (BlueBox/HTTP)                 ║`);
  console.log(`║  Channels:    ${CHANNELS.length} rooms available                   ║`);
  console.log(`║  Zones:       ${ZONES.length} zones configured                     ║`);
  console.log(`╚═══════════════════════════════════════════════════════╝`);
});

  httpServer.listen(HTTP_PORT, () => {
    console.log(`HTTP API running on port ${HTTP_PORT}`);
    console.log(`Original game: http://127.0.0.1:${HTTP_PORT}/`);
  });
}).catch((error) => {
  console.error('Failed to start Ekoloko local server:', error);
  process.exit(1);
});
