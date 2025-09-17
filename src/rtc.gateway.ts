import { Readable } from 'node:stream';
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { ConnectedSocket, MessageBody, OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import OpenAI from 'openai';
import { Server, Socket } from 'socket.io';

@WebSocketGateway()
export class RtcGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() io: Server;

  // Map of socket.id → collected audio chunks
  private audioBuffers: Map<string, Buffer[]> = new Map();
  private elevenLabsClient = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
  private openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

  handleConnection(client: Socket) {
    console.log('✅ client connected:', client.id);
    this.audioBuffers.set(client.id, []); // init buffer for client
  }

  handleDisconnect(client: Socket) {
    console.log('❌ client disconnected:', client.id);
    this.io.emit('peer-disconnect', client.id);

    // 🗑️ INSTRUCTIONS: REMOVE BUFFER
    this.audioBuffers.delete(client.id);
  }

  async translateText(text: string, lang: string) {
    const response = await this.openai.chat.completions.create({
      model: 'gpt-5-nano',
      messages: [
        {
          role: 'system',
          content: `You are a translation assistant. Translate the user's text into ${lang}.`,
        },
        {
          role: 'user',
          content: text,
        },
      ],
    });
    return response.choices[0].message.content;
  }

  @SubscribeMessage('signal')
  handleSignal(
    @ConnectedSocket() socket: Socket,
    @MessageBody()
    payload: { target: string; data: unknown },
  ) {
    const { target, data } = payload ?? {};
    if (!target) return;
    this.io.to(target).emit('signal', { sender: socket.id, data });
  }

  @SubscribeMessage('join')
  handleJoin(@ConnectedSocket() socket: Socket, @MessageBody() roomId: string) {
    console.log(`${socket.id} joined ${roomId}`);
    socket.join(roomId);
    socket.to(roomId).emit('new-peer', socket.id);
  }

  // 🎤 Receive audio frames from browser (base64 PCM16 or ArrayBuffer)
  @SubscribeMessage('audio-chunk')
  handleAudioFrame(@ConnectedSocket() socket: Socket, @MessageBody() data: ArrayBuffer) {
    const buf = Buffer.from(data); // convert ArrayBuffer → Node Buffer
    const chunks = this.audioBuffers.get(socket.id) ?? [];
    chunks.push(buf);
    this.audioBuffers.set(socket.id, chunks);

    console.log(`🎧 got chunk from ${socket.id}, total chunks=${chunks.length}`);
  }

  // ✅ Commit buffer and request final response
  @SubscribeMessage('audio-stop')
  async handleStopSTT(@ConnectedSocket() socket: Socket, @MessageBody() data: { roomId: string; lang: string }) {
    console.log('audio-stop', data);

    const { roomId, lang } = data;
    const chunks = this.audioBuffers.get(socket.id) ?? [];
    const finalBuffer = Buffer.concat(chunks);

    // cleanup buffer
    this.audioBuffers.delete(socket.id);

    // Convert PCM → WAV
    const wavBuffer = this.encodeWav(finalBuffer);

    // ✅ STT
    const transcription: any = await this.elevenLabsClient.speechToText.convert({
      file: wavBuffer,
      modelId: 'scribe_v1',
    });

    const textOriginal = transcription?.text;
    this.io.to(roomId).emit('stt-text', {
      sender: socket.id,
      text: textOriginal,
      type: 'original',
      lang,
    });

    // ✅ Translate
    const translated = await this.translateText(textOriginal, lang);
    console.log('Translated:', translated);

    this.io.to(roomId).emit('stt-text', {
      sender: socket.id,
      text: translated,
      type: 'translated',
      lang,
    });

    // ✅ TTS (ElevenLabs WS)
    let voiceId = 'f5HLTX707KIM4SzJYzSz';
    if (lang === 'spa') voiceId = '2dfOetxQ16X5rqsIA5wN';

    const audioStream: any = await this.elevenLabsClient.textToSpeech.convert(voiceId, {
      outputFormat: 'mp3_44100_128',
      text: translated,
      modelId: 'eleven_multilingual_v2',
    });

    console.log('Audio:');
    // 🗜️ Collect ReadableStream → Buffer
    const audioBuf = await this.streamToBuffer(audioStream);

    // 📡 Emit to frontend (base64 encoded)
    socket.to(roomId).emit('tts-audio', {
      sender: socket.id,
      audio: audioBuf.toString('base64'),
      format: 'mp3',
    });
  }

  private encodeWav(int16Buffer: Buffer, sampleRate = 16000, numChannels = 1): Buffer {
    const byteRate = sampleRate * numChannels * 2;
    const blockAlign = numChannels * 2;
    const buffer = Buffer.alloc(44 + int16Buffer.length);

    // "RIFF" chunk descriptor
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + int16Buffer.length, 4);
    buffer.write('WAVE', 8);

    // "fmt " sub-chunk
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16); // PCM
    buffer.writeUInt16LE(1, 20); // PCM = 1
    buffer.writeUInt16LE(numChannels, 22);
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(byteRate, 28);
    buffer.writeUInt16LE(blockAlign, 32);
    buffer.writeUInt16LE(16, 34); // bits per sample

    // "data" sub-chunk
    buffer.write('data', 36);
    buffer.writeUInt32LE(int16Buffer.length, 40);

    int16Buffer.copy(buffer, 44);

    return buffer;
  }

  private async streamToBuffer(stream: Readable): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
}
