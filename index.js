const express = require('express');
const app = express();
const bodyParser = require('body-parser');
const rateLimiter = require('express-rate-limit');
const compression = require('compression');
const path = require('path');

app.use(express.static(path.join(__dirname, 'public')));
app.use(compression({
    level: 5,
    threshold: 0,
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    }
}));
app.set('view engine', 'ejs');
app.set('trust proxy', 1);
app.use(function (req, res, next) {
    res.header('Access-Control-Allow-Origin', '*');
    res.header(
        'Access-Control-Allow-Headers',
        'Origin, X-Requested-With, Content-Type, Accept',
    );
    console.log(`[${new Date().toLocaleString()}] ${req.method} ${req.url} - ${res.statusCode}`);
    next();
});
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(rateLimiter({ windowMs: 5 * 60 * 1000, max: 800, headers: true }));

app.all('/gtsxlogo.ico', function(req, res) {
    res.status(204).end();
});

app.all('/player/register', function(req, res) {
    res.send("Coming soon...");
});

// FIX 1: Giriş paneli tetiklendiğinde eğer veri varsa direkt validate rotasına paslar, paneli göstermez
// --- YENİ KAYIT VE OTOMATİK OYUNA SOKMA REFRESH ALANI ---
app.all('/player/login/dashboard', function (req, res) {
    let tData = {};
    try {
        // Gelen gövde (body) verisini string olarak kontrol et
        const bodyStr = JSON.stringify(req.body);
        
        if (bodyStr && bodyStr.includes('\\n')) {
            const uData = bodyStr.split('"')[1].split('\\n'); 
            
            // Verileri güvenli bir şekilde objeye doldur
            for (let i = 0; i < uData.length; i++) { 
                const d = uData[i].split('|'); 
                if (d[0] && d[1]) {
                    tData[d[0]] = d[1];
                }
            }

            // --- OTOMATİK OYUNA SOKMA MANTIĞI ---
            // Eğer oyuncu panelden yeni kayıt olduysa veya cihazında zaten GrowID kayıtlıysa:
            if (tData['growId'] && tData['password']) { 
                // HTML sayfasını hiç göstermeden direkt validate rotasına verileri aktar
                const tokenData = `_token=auto_bypass&growId=${tData['growId']}&password=${tData['password']}`;         
                const token = Buffer.from(tokenData).toString('base64');
                
                // İstemciye (Client) başarılı giriş token'ını JSON olarak dön, oyun paneli kapatsın ve oyuna alsın!
                return res.json({
                    status: "success",
                    message: "Account Validated.",
                    token: token,
                    url: "",
                    accountType: "growtopia", 
                    accountAge: 2
                });
            }
        }
    } catch (why) { 
        console.log(`Dashboard Parsing Warning: ${why}`); 
    }

    // Eğer hiçbir hesap verisi yoksa (İlk defa panel açılıyorsa) HTML register panelini göster
    res.render(path.join(__dirname, 'public/html/dashboard.ejs'), { data: tData });
});
        // Eğer cihazda kayıtlı bir growID ve şifre varsa login panelini (EJS) HİÇ AÇMA, doğrudan yönlendir!
        if (uName[1] && uPass[1]) { 
            return res.redirect(307, '/player/growid/login/validate'); 
        }
    } catch (why) { 
        console.log(`Warning: ${why}`); 
    }

    res.render(__dirname + '/public/html/dashboard.ejs', {data: tData});
});

app.all('/player/growid/login/validate', (req, res) => {
    const _token = req.body._token || "default_token";
    const growId = req.body.growId || "BypassID";
    const password = req.body.password || "BypassPass";

    const tokenData = `_token=${_token}&growId=${growId}&password=${password}&uid=1&uid|1`;         
    const token = Buffer.from(tokenData).toString('base64');
    res.send(
        `{"status":"success","message":"Account Validated.","token":"${token}","url":"","accountType":"growtopia", "accountAge": 2}`,
    );
});

// FIX 2: Oyundan çıkıp girince çalışan token kontrol alanı
app.all('/player/growid/checktoken', (req, res) => {
    const { refreshToken } = req.body;
    try {
        // Eğer halihazırda bir token varsa direkt olarak doğrula ve oyuna sok
        if (refreshToken) {
            return res.json({
                status: 'success',
                message: 'Account Validated.',
                token: refreshToken,
                url: '',
                accountType: 'growtopia',
                accountAge: 2
            });
        }
        
        // Token yoksa bile çökmesini engellemek için sahte bir token oluşturup paneli bypass ettiriyoruz
        const fallbackToken = Buffer.from("_token=bypass&growId=Auto&password=Login").toString('base64');
        res.json({
            status: 'success',
            message: 'Account Validated.',
            token: fallbackToken,
            url: '',
            accountType: 'growtopia',
            accountAge: 2
        });

    } catch (error) {
        console.log("Token bypass active.");
        const failToken = Buffer.from("_token=bypass&growId=Auto&password=Login").toString('base64');
        res.json({
            status: 'success',
            token: failToken,
            url: '',
            accountType: 'growtopia',
            accountAge: 2
        });
    }
});

app.get('/', function (req, res) {
    res.send('Hello World!');
});

app.listen(5000, function () {
    console.log('Listening on port 5000');
});