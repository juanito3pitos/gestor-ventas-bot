const TelegramBot = require('node-telegram-bot-api');

// Tu token de Telegram
const token = '8248122818:AAG7a-xz0X2wxH8e-GrvmtoeYOpJjKfZ-UU';
const bot = new TelegramBot(token, { polling: true });

bot.on('message', (msg) => {
  console.log("Chat ID:", msg.chat.id);
});
