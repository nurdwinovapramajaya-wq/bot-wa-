const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, downloadMediaMessage } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode-terminal');
const moment = require('moment-timezone');
const fs = require('fs');

// Atur zona waktu Indonesia
moment.tz.setDefault('Asia/Jakarta');

async function runBot() {
    // Simpan sesi login di folder 'sesi'
    const { state, saveCreds } = await useMultiFileAuthState('sesi');

    // Buat koneksi ke WhatsApp
    const sock = makeWASocket({
        auth: state,
        printQRInTerminal: true, // Tampilkan QR di layar
        syncFullHistory: false,  // Matikan agar tidak berat
        markOnlineOnConnect: true
    });

    // Simpan data login jika ada perubahan
    sock.ev.on('creds.update', saveCreds);

    // === PENANGANAN KONEKSI ===
    sock.ev.on('connection.update', (update) => {
        const { connection, qr, error } = update;

        if (qr) {
            console.log('=================================');
            console.log('👉 SCAN KODE QR DI BAWAH INI 👈');
            console.log('=================================');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'open') {
            console.log('✅ BOT BERHASIL TERHUBUNG KE WHATSAPP!');
            console.log('🕒 Waktu masuk:', moment().format('DD-MM-YYYY HH:mm:ss'));
        }

        if (connection === 'close') {
            let alasan = error?.message || 'Tidak diketahui';
            console.log(`❌ Koneksi terputus: ${alasan}`);

            // Jika bukan karena keluar akun, nyalakan ulang bot
            if (error?.output?.statusCode !== DisconnectReason.loggedOut) {
                console.log('🔄 Menghubungkan ulang...');
                runBot();
            } else {
                console.log('🚪 Keluar dari akun. Hapus folder "sesi" untuk login ulang.');
            }
        }
    });

    // === PENANGANAN PESAN MASUK ===
    sock.ev.on('messages.upsert', async (pesanMasuk) => {
        const pesan = pesanMasuk.messages[0];
        
        // Abaikan pesan dari diri sendiri atau pesan status
        if (!pesan.key.fromMe && !pesan.key.remoteJid.includes('status@broadcast')) {
            
            const pengirim = pesan.key.remoteJid; // Nomor pengirim
            const teks = pesan.message?.conversation || pesan.message?.extendedTextMessage?.text || '';
            const teksKecil = teks.toLowerCase().trim(); // Ubah ke huruf kecil agar deteksi mudah

            console.log(`📩 Pesan dari ${pengirim}: ${teks || '[Bukan pesan teks]'}`);

            try {
                // === DAFTAR PERINTAH & BALASAN ===
                
                // 1. Perintah Menu / Bantuan
                if (teksKecil === 'menu' || teksKecil === 'halo' || teksKecil === 'hai') {
                    const balasan = `👋 Halo! Saya adalah Bot Asisten Anda.

📋 *Daftar Perintah:*
➤ *menu* - Menampilkan daftar perintah
➤ *waktu* - Menampilkan jam & tanggal sekarang
➤ *info* - Informasi tentang bot
➤ *p* / *ping* - Cek respon bot
➤ *siapa kamu* - Mengetahui identitas saya

Silakan ketik perintah yang Anda inginkan 😊`;

                    await sock.sendMessage(pengirim, { text: balasan });
                }

                // 2. Perintah Waktu & Tanggal
                else if (teksKecil === 'waktu' || teksKecil === 'jam') {
                    const waktuSekarang = moment().format('dddd, DD MMMM YYYY || HH:mm:ss');
                    await sock.sendMessage(pengirim, { 
                        text: `🕒 Waktu saat ini:\n${waktuSekarang}` 
                    });
                }

                // 3. Perintah Info Bot
                else if (teksKecil === 'info') {
                    await sock.sendMessage(pengirim, { 
                        text: `🤖 *Bot WhatsApp Otomatis*\nVersi: 2.0.0\nDibuat dengan Node.js & Baileys\nFungsi: Membalas pesan otomatis dan membantu tugas sederhana.` 
                    });
                }

                // 4. Perintah Ping / Tes Respon
                else if (teksKecil === 'ping' || teksKecil === 'p') {
                    const waktuAwal = Date.now();
                    const kirim = await sock.sendMessage(pengirim, { text: '🏓 Pong!' });
                    const waktuRespon = Date.now() - waktuAwal;
                    await sock.sendMessage(pengirim, { text: `🏓 Pong!\n⚡ Kecepatan respon: ${waktuRespon} ms` });
                }

                // 5. Jawaban Pertanyaan Sederhana
                else if (teksKecil.includes('siapa kamu')) {
                    await sock.sendMessage(pengirim, { text: 'Saya adalah program komputer yang dibuat untuk membalas pesan Anda secara otomatis. 😄' });
                }

                else if (teksKecil.includes('terima kasih')) {
                    await sock.sendMessage(pengirim, { text: 'Sama-sama! Senang bisa membantu 😊' });
                }

                // 6. Jawaban Umum / Jika pesan tidak dikenali
                else if (teks) {
                    await sock.sendMessage(pengirim, { 
                        text: `✅ Pesan Anda sudah saya terima.\n\nMaaf, saya belum mengerti perintah *"${teks}"*. Silakan ketik *menu* untuk melihat apa saja yang bisa saya lakukan.` 
                    });
                }

            } catch (err) {
                console.error('⚠️ Terjadi kesalahan saat membalas pesan:', err);
            }
        }
    });
}

// Jalankan bot
runBot();
                      
