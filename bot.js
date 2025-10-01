const TelegramBot = require('node-telegram-bot-api');

// Tu token de Telegram
const token = '8248122818:AAG7a-xz0X2wxH8e-GrvmtoeYOpJjKfZ-UU';
const bot = new TelegramBot(token, { polling: true });

// Usuarios vendedores
const vendedores = ["Martin", "Alex", "Juan"];

// Stock inicial: cada vendedor tiene 10 unidades por sabor
const sabores = ["Strawberry Watermelon","Mixed Berries","Watermelon ice","Strawberry ice","Blueberry ice","Lemon lime","Strawberry kiwi","Strawberry"];
let stock = {};
vendedores.forEach(v => {
  stock[v] = {};
  sabores.forEach(sabor => stock[v][sabor] = 10);
});

// Total de caja por vendedor
let totalCaja = {};
vendedores.forEach(v => totalCaja[v] = 0);

// Precios disponibles
const precios = ["10","12","15"];

// Guardar pedidos pendientes por usuario
let pedidosPendientes = {};

// Emojis por sabor
const emojisSabores = {
  "Strawberry Watermelon": "🍓🍉",
  "Mixed Berries": "🍓🫐",
  "Watermelon ice": "🍉❄️",
  "Strawberry ice": "🍓❄️",
  "Blueberry ice": "🫐❄️",
  "Lemon lime": "🍋🍈",
  "Strawberry kiwi": "🍓🥝",
  "Strawberry": "🍓"
};

// MENÚ PRINCIPAL
const menuPrincipal = (chatId) => {
  bot.sendMessage(chatId, "📋 *Menú Principal*", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🛒 Registrar Venta", callback_data: "registrar_venta" }],
        [{ text: "📊 Stock", callback_data: "ver_stock" }],
        [{ text: "💰 Total de Caja", callback_data: "total_caja" }],
        [{ text: "⚙️ Editar Stock", callback_data: "editar_stock" }]
      ]
    },
    parse_mode: "Markdown"
  });
};

// BOTÓN DE BORRAR / VOLVER
const volverMenu = [{ text: "⬅️ Volver al Menú", callback_data: "volver_menu" }];

// COMANDO DE INICIO
bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, `👋 ¡Hola ${msg.from.first_name}! Bienvenido al *Gestor de Vapers*.`);
  menuPrincipal(msg.chat.id);
});

// MANEJO DE BOTONES INLINE
bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const data = query.data;

  // Volver al menú principal
  if(data === "volver_menu"){
    await bot.editMessageText("📋 Volviendo al menú principal...", {chat_id: chatId, message_id: query.message.message_id});
    menuPrincipal(chatId);
    return;
  }

  // Registrar venta
  if(data === "registrar_venta"){
    const tecladoVendedores = vendedores.map(v => ([{ text: v, callback_data: `vendedor_${v}`}] ));
    tecladoVendedores.push(volverMenu);
    await bot.editMessageText("👤 *Selecciona el vendedor que registra la venta:*",
      {chat_id: chatId, message_id: query.message.message_id, reply_markup: {inline_keyboard: tecladoVendedores}, parse_mode:"Markdown"});
    return;
  }

  if(data.startsWith("vendedor_")){
    const vendedor = data.split("_")[1];
    pedidosPendientes[chatId] = { vendedor };

    const keyboardPrecios = precios.map(p => ([{ text: `${p}€ 💶`, callback_data: `precio_${p}` }]));
    keyboardPrecios.push(volverMenu);

    await bot.editMessageText(`💰 Vendedor: *${vendedor}*\n\nSelecciona el precio del vaper:`, {
      chat_id: chatId, message_id: query.message.message_id,
      reply_markup: {inline_keyboard: keyboardPrecios}, parse_mode:"Markdown"
    });
    return;
  }

  if(data.startsWith("precio_")){
    const precio = parseInt(data.split("_")[1]);
    pedidosPendientes[chatId].precio = precio;

    const vendedor = pedidosPendientes[chatId].vendedor;
    const tecladoSabores = sabores.map(sabor => ([{
      text: `${emojisSabores[sabor]} ${sabor} (${stock[vendedor][sabor]} uds)`,
      callback_data: `sabor_${sabor}`
    }]));
    tecladoSabores.push(volverMenu);

    await bot.editMessageText(`💰 Precio seleccionado: *${precio}€*\n\n🍬 Selecciona el sabor:`, {
      chat_id: chatId, message_id: query.message.message_id,
      reply_markup: {inline_keyboard: tecladoSabores}, parse_mode:"Markdown"
    });
    return;
  }

  if(data.startsWith("sabor_")){
    const sabor = data.split("_")[1];
    const pedido = pedidosPendientes[chatId];
    pedido.sabor = sabor;

    const keyboardConfirm = [
      [{ text: "✅ Confirmar Venta", callback_data: "confirmar" }],
      [{ text: "❌ Cancelar", callback_data: "cancelar" }],
      [...volverMenu]
    ];

    await bot.editMessageText(
      `📝 *Resumen del pedido:*\n\n👤 Vendedor: *${pedido.vendedor}*\n${emojisSabores[sabor]} Vaper: *${sabor}*\n💰 Precio: *${pedido.precio}€*\n\n✅ Presiona "Confirmar" para finalizar la venta o "Cancelar" para abortar.`,
      { chat_id: chatId, message_id: query.message.message_id, reply_markup: {inline_keyboard: keyboardConfirm}, parse_mode:"Markdown" }
    );
    return;
  }

  // Confirmar venta (sin pedir nombre)
  if(data === "confirmar"){
    const pedido = pedidosPendientes[chatId];
    const vendedor = pedido.vendedor;

    if(stock[vendedor][pedido.sabor] > 0){
      stock[vendedor][pedido.sabor]--;
      totalCaja[vendedor] += pedido.precio;

      await bot.editMessageText(
        `🎉 ¡Venta registrada! Se vendió 1 unidad de ${emojisSabores[pedido.sabor]} *${pedido.sabor}* por *${pedido.precio}€*.\n📊 Stock restante: ${stock[vendedor][pedido.sabor]} uds`,
        { chat_id: chatId, message_id: query.message.message_id, parse_mode:"Markdown" }
      );

      // Notificar al jefe
      const mensajeJefe = `📢 *Nueva Venta Registrada*\n\n👤 Vendedor: ${vendedor}\n🍬 Vaper: ${pedido.sabor}\n💰 Precio: ${pedido.precio}€\nStock restante: ${stock[vendedor][pedido.sabor]} uds`;
      bot.sendMessage(1669029456, mensajeJefe, {parse_mode:"Markdown"});

      delete pedidosPendientes[chatId];
    } else {
      bot.editMessageText(`❌ Lo sentimos, ${emojisSabores[pedido.sabor]} *${pedido.sabor}* está agotado para ${vendedor}.`,
        {chat_id: chatId, message_id: query.message.message_id, parse_mode:"Markdown"});
    }
    return;
  }

  // Cancelar venta
  if(data === "cancelar"){
    delete pedidosPendientes[chatId];
    bot.editMessageText("❌ Pedido cancelado. Puedes iniciar uno nuevo desde el menú principal.", {
      chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard:[volverMenu]}
    });
    return;
  }

  // Ver stock
  if(data === "ver_stock"){
    const tecladoVendedores = vendedores.map(v => ([{ text: v, callback_data: `stock_${v}`}] ));
    tecladoVendedores.push(volverMenu);
    await bot.editMessageText("📊 *Selecciona un vendedor para ver su stock:*",
      {chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard: tecladoVendedores}, parse_mode:"Markdown"});
    return;
  }

  if(data.startsWith("stock_")){
    const vendedor = data.split("_")[1];
    let mensaje = `📊 *Stock de ${vendedor}:*\n\n`;
    sabores.forEach(sabor => {
      mensaje += `${emojisSabores[sabor]} ${sabor}: ${stock[vendedor][sabor]} uds\n`;
    });
    bot.editMessageText(mensaje, {chat_id: chatId, message_id: query.message.message_id, parse_mode:"Markdown", reply_markup:{inline_keyboard:[volverMenu]}});
    return;
  }

  // Total de caja
  if(data === "total_caja"){
    const tecladoVendedores = vendedores.map(v => ([{ text: v, callback_data: `caja_${v}`}] ));
    tecladoVendedores.push(volverMenu);
    await bot.editMessageText("💰 *Selecciona un vendedor para ver su total de caja:*",
      {chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard: tecladoVendedores}, parse_mode:"Markdown"});
    return;
  }

  if(data.startsWith("caja_")){
    const vendedor = data.split("_")[1];
    let mensaje = `💰 *Total de caja de ${vendedor}:*\n\nDinero total: ${totalCaja[vendedor]}€\n`;
    let vendidos = 0;
    sabores.forEach(sabor => {
      const vendidosSabor = 10 - stock[vendedor][sabor];
      vendidos += vendidosSabor;
      if(vendidosSabor > 0) mensaje += `${emojisSabores[sabor]} ${sabor}: ${vendidosSabor} vendidos\n`;
    });
    mensaje += `\nTotal de vapers vendidos: ${vendidos}`;
    bot.editMessageText(mensaje, {chat_id: chatId, message_id: query.message.message_id, parse_mode:"Markdown", reply_markup:{inline_keyboard:[volverMenu]}});
    return;
  }

  // EDITAR STOCK
  if(data === "editar_stock"){
    const tecladoVendedores = vendedores.map(v => ([{ text: v, callback_data: `editar_${v}`}] ));
    tecladoVendedores.push(volverMenu);
    await bot.editMessageText("⚙️ *Selecciona un vendedor para editar su stock:*",
      {chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard:tecladoVendedores}, parse_mode:"Markdown"});
    return;
  }

  if(data.startsWith("editar_")){
    const vendedor = data.split("_")[1];
    const tecladoSabores = sabores.map(sabor => ([{
      text: `${emojisSabores[sabor]} ${sabor}: ${stock[vendedor][sabor]} uds ➕`,
      callback_data: `sumar_${vendedor}_${sabor}`
    }]));
    tecladoSabores.push(volverMenu);
    await bot.editMessageText(`⚙️ *Editar stock de ${vendedor}:*`, {
      chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard: tecladoSabores}, parse_mode:"Markdown"
    });
    return;
  }

  if(data.startsWith("sumar_")){
    const [_, vendedor, sabor] = data.split("_");
    stock[vendedor][sabor]++;
    bot.answerCallbackQuery(query.id, { text: `Se sumó 1 unidad a ${sabor} de ${vendedor}.` });
    // Actualizar mensaje
    const tecladoSabores = sabores.map(s => ([{
      text: `${emojisSabores[s]} ${s}: ${stock[vendedor][s]} uds ➕`,
      callback_data: `sumar_${vendedor}_${s}`
    }]));
    tecladoSabores.push(volverMenu);
    await bot.editMessageText(`⚙️ *Editar stock de ${vendedor}:*`, {
      chat_id: chatId, message_id: query.message.message_id, reply_markup:{inline_keyboard: tecladoSabores}, parse_mode:"Markdown"
    });
    return;
  }

});
