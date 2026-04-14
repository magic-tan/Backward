const express = require('express')
const bodyParser = require('body-parser')

const app = express()
const PORT = 3000

app.use(bodyParser.json({ limit: '50mb' }))

app.post('/v1/chat/completions', (req, res) => {
  const { model, messages } = req.body

  console.log(`收到请求，模型: ${model || '未指定'}`)
  console.log(`消息数量: ${messages ? messages.length : 0}`)

  let hasImage = false
  if (messages) {
    for (const msg of messages) {
      if (Array.isArray(msg.content)) {
        for (const part of msg.content) {
          if (part.type === 'image_url') {
            hasImage = true
            break
          }
        }
      }
    }
  }

  setTimeout(() => {
    let mockPrompt = ''

    if (hasImage) {
      mockPrompt = `【图片提示词反推结果】

1. 主体内容：一个年轻女子，微笑，手捧鲜花，站在公园里
2. 背景环境：公园，阳光明媚，绿树成荫，蓝天白云，微风
3. 风格参数：写实主义，高质量，8K分辨率，Canon EOS R5，f/2.8，1/250s
4. 技术细节：
   - 正提示词：beautiful woman, flowers, park, sunny day, high quality, realistic
   - 负提示词：blurry, low quality, bad lighting, distorted
   - 种子值：12345
   - 采样方法：DPM++ 2M Karras
   - 步数：50

生成时间：${new Date().toLocaleString()}`
    } else {
      mockPrompt = `【视频提示词反推结果】

【00:00-00:02】
镜头描述：一个年轻女子走进公园，手里拿着鲜花，面带微笑
氛围：阳光明媚，欢快，自然

【00:02-00:04】
镜头描述：女子在公园的长椅上坐下，轻抚鲜花
氛围：平静，温馨，舒适

【00:04-00:06】
镜头描述：女子看向远方，阳光洒在她的脸上
氛围：温暖，宁静，美好

生成时间：${new Date().toLocaleString()}`
    }

    res.json({
      id: 'chatcmpl-' + Date.now(),
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: model || 'mock-model',
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content: mockPrompt
          },
          finish_reason: 'stop'
        }
      ],
      usage: {
        prompt_tokens: 100,
        completion_tokens: 200,
        total_tokens: 300
      }
    })
  }, 800)
})

app.listen(PORT, () => {
  console.log(`Mock API服务器运行在 http://localhost:${PORT}`)
  console.log('API端点: POST /v1/chat/completions')
  console.log('')
  console.log('在应用中配置:')
  console.log('API端点: http://localhost:3000/v1/chat/completions')
  console.log('API密钥: test-key (任意字符串)')
})
