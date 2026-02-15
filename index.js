export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("Persian Net Ai Pro Ultra Bubble Running")

    const update = await request.json()
    const message = update.message
    const callback = update.callback_query

    // ===== CALLBACK =====
    if (callback) {
      const chatId = callback.message.chat.id
      const msgId = callback.message.message_id
      const userId = callback.from.id
      const data = callback.data

      if (data === "home") await editMessage(env, chatId, msgId, homeMenu())
      if (data === "session") await startSession(env, chatId, userId)
      if (data === "end_session") await endSession(env, chatId, userId)
      if (data === "about") await editMessage(env, chatId, msgId, aboutPage())
      if (data === "settings") await editMessage(env, chatId, msgId, settingsPage())
      return new Response("ok")
    }

    // ===== START =====
    if (message?.text === "/start") {
      await sendMessage(env, message.chat.id, homeMenu())
      return new Response("ok")
    }

    // ===== SESSION CHAT =====
    if (message?.text && message.chat.id) {
      const chatId = message.chat.id
      const userId = message.from.id
      const text = message.text

      const sessionKey = `session_${userId}`
      const sessionActive = await env.DB.get(sessionKey)

      if (sessionActive) {
        await typing(env, chatId)

        const memoryKey = `memory_${userId}`
        let history = await env.DB.get(memoryKey, "json") || []
        history.push({ role: "user", content: text })

        // خلاصه‌سازی مکالمه طولانی
        if (history.length > 12) history = history.slice(-10)

        const aiResp = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${env.OPENAI_API_KEY}`
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: history.slice(-6)
          })
        })

        const data = await aiResp.json()
        const reply = data.choices?.[0]?.message?.content || "⚠ خطا در دریافت پاسخ"

        history.push({ role: "assistant", content: reply })
        await env.DB.put(memoryKey, JSON.stringify(history.slice(-10)))

        // حباب‌های پیام با تم Dark/Silver
        const timestamp = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
        const userBubble = `💬 ${message.from.first_name} | ${timestamp}\n${text}`
        const aiBubble = `🤖 Persian Net Ai | ${timestamp}\n${reply}`

        await sendMessage(env, chatId, { text: `${userBubble}\n\n${aiBubble}` })
        return new Response("ok")
      }
    }

    return new Response("ok")
  }
}

/* ---------- UI Pages ---------- */
function homeMenu() {
  return {
    text: `Persian Net Ai Pro Ultra
💼 Focus Mode

یک گزینه را انتخاب کنید`,
    keyboard: {
      inline_keyboard: [
        [{ text: "شروع جلسه", callback_data: "session" }],
        [{ text: "تنظیمات", callback_data: "settings" }],
        [{ text: "درباره", callback_data: "about" }]
      ]
    }
  }
}

function aboutPage() {
  return {
    text: `Persian Net Ai Pro Ultra
نسخه شخصی
حس ChatGPT لوکس
حبابی + Dark/Silver مینیمال`,
    keyboard: { inline_keyboard: [[{ text: "بازگشت", callback_data: "home" }]] }
  }
}

function settingsPage() {
  return {
    text: `تنظیمات Workspace
Focus Mode و Session Management
تغییر تم و مدیریت چند Session`,
    keyboard: { inline_keyboard: [[{ text: "بازگشت", callback_data: "home" }]] }
  }
}

/* ---------- Session Management ---------- */
async function startSession(env, chatId, userId) {
  await env.DB.put(`session_${userId}`, "true")
  await env.DB.delete(`memory_${userId}`)
  await sendMessage(env, chatId, { text: "🟢 جلسه شروع شد. پیام خود را ارسال کنید" })
}

async function endSession(env, chatId, userId) {
  await env.DB.delete(`session_${userId}`)
  await sendMessage(env, chatId, { text: "🔴 جلسه پایان یافت. به منو اصلی بازگشتید" })
}

/* ---------- API Helpers ---------- */
async function sendMessage(env, chatId, content) {
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: content.text })
  })
}

async function editMessage(env, chatId, messageId, content) {
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text: content.text,
      reply_markup: content.keyboard
    })
  })
}

async function typing(env, chatId) {
  await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendChatAction`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, action: "typing" })
  })
}

