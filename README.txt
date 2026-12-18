LETRICKS ONLINE (magkakahiwalay na device)

A) SAME WIFI, WALANG INTERNET
 1. Mag-install ng Node.js (nodejs.org) sa isang laptop/PC. Ito ang "host computer".
 2. Ikonekta ang laptop at ang mga phone sa iisang wifi (o sa hotspot ng isang phone; hindi kailangan ng data).
 3. Sa folder na ito: i-double-click ang START-WINDOWS.bat (o ilagay ang: node server.js).
 4. May lalabas na address, hal. http://192.168.1.5:3000. Buksan iyon sa lahat ng phone/PC.
 5. Ang host ay "Gumawa ng room". Ang iba ay "Sumali" gamit ang 4-letter code.

B) INTERNET (magkakalayo ang players)
 I-upload ang folder na ito sa GitHub, tapos mag-deploy ng "Web Service" sa Render.com o Railway.app
 (Build: wala. Start command: node server.js). Ibahagi ang URL na ibibigay nila.

Kung may nag-disconnect sa gitna ng laro, ang bot ang maglalaro para sa kanya pagkatapos ng 15 segundo.
Kapag nag-restart ang server, nawawala ang mga room.
