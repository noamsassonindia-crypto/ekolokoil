# Ekoloko Server

שחזור חלקי של שרת המשחק Ekoloko.

## התקנה

```bash
cd server
npm install
npm start
```

## הרצה

```bash
npm start
```

השרת ירוץ על:
- HTTP: http://localhost:8080
- WebSocket: ws://localhost:8080

## API

### REST API

- `GET /api/rooms` - רשימת חדרים
- `GET /api/room/:id/players` - שחקנים בחדר
- `GET /api/user/:username` - נתוני משתמש
- `POST /api/login` - התחברות
- `POST /api/register` - הרשמה

### WebSocket Actions

- `login` - התחברות
- `register` - הרשמה
- `join_room` - הצטרף לחדר
- `leave_room` - עזיבת חדר
- `chat` - שליחת הודעת צ׳אט
- `get_rooms` - קבלת רשימת חדרים
- `get_players` - קבלת רשימת שחקנים
- `get_user_data` - קבלת נתוני משתמש
- `update_position` - עדכון מיקום
- `trade_request` - בקשת סחר
- `trade_accept` - קבלת סחר
- `trade_cancel` - ביטול סחר
- `send_item` - שליחת פריט
- `use_item` - שימוש בפריט

## הערה

זהו שחזור חלקי בלבד. המשחק המקורי השתמש ב-SmartFoxServer 
(פרוטוקול בינארי TCP). שרת זה משתמש ב-WebSocket + JSON 
ומספק פונקציונליות בסיסית בלבד.

חסרים:
- משחקי מיני (Flash)
- NPCs ואנימציות
- חנות פריטים
- מערכת רמות מלאה
- משחקיות אמיתית
