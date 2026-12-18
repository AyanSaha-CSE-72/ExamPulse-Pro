# ExamPulse Pro API server

Node.js + Express backend for the ExamPulse Pro frontend. It exposes five collections –
**Institutes, Exams, Students, OMR_Results, SMS_Logs** – and the Bangladeshi SMS gateway integration
(**BulkSMSBD** and **SSL Wireless**).

The frontend talks to this server automatically when it is reachable (see *Connect the frontend*); otherwise it
falls back to browser `localStorage`, so the app always works.

## Run

```bash
cd server
npm install
npm start            # http://localhost:4000/api
PORT=8080 npm start  # custom port
```

Data is persisted to `server/data/db.json` (override with `EXAMPULSE_DATA_DIR`). The repository layer in
`db.js` is the only file you need to replace to move to MongoDB, Firestore or Supabase – the schemas in
`schemas.js` map 1:1 to tables/collections.

## Collections & schemas

| Collection | Key fields | Unique index |
| --- | --- | --- |
| `institutes` | `name`, `eiin`, `sms` (gateway settings), `smsBalance` | `id` |
| `exams` | `mode` (Academic/Admission), `questionCount` (20/40/50/100), `marking {marksPerCorrect, negativePerWrong}`, `answerKeys {A,B,C,D}` | `id` |
| `students` | `roll`, `name`, `className`, `guardianPhone` (01XXXXXXXXX) | `id`, (`instituteId`,`roll`) |
| `omr_results` | `examId`, `roll`, `set`, counts, `score`, `gpa`, `meritPosition`, `bubbleReads` | `id`, (`examId`,`roll`) |
| `sms_logs` | `recipient`, `gateway`, `language`, `body`, `segments`, `status`, `cost`, `providerMessageId` | `id` |

## REST API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Liveness + collection counts |
| GET | `/api/:collection` | List a collection |
| PUT | `/api/:collection/batch` | Upsert `{ items: [...] }` (validated) |
| DELETE | `/api/:collection/:id` | Delete one document |
| POST | `/api/sms/send-bulk` | `{ items: SmsLog[] }` → calls the gateway for each recipient, returns updated logs |
| GET | `/api/sms/logs?examId=` / `?ids=` | Delivery status (polled by the frontend) |
| GET | `/api/sms/balance` | Remaining SMS balance (BulkSMSBD `getBalanceApi`) |
| POST | `/api/sms/dlr` | Delivery-report callback: `{ ref, status, reason }` → Delivered / Failed |

## SMS gateways

Credentials come from the institute record saved in the UI (*Settings → SMS gateway*) or from env vars:

```bash
SMS_API_KEY=...        SMS_SENDER_ID=8809610000        # BulkSMSBD
SMS_SSL_SID=...                                        # SSL Wireless SID
```

* **BulkSMSBD** – `GET https://bulksmsbd.net/api/smsapi?api_key=&type=text&number=88017…&senderid=&message=`
  (success response code `2020`). Balance: `POST https://bulksmsbd.net/api/getBalanceApi`.
* **SSL Wireless** – `POST https://smsplus.sslwireless.com/api/v3/send-sms` (JSON `api_token, sid, msisdn, sms, csms_id`)
  and `/send-sms/bulk` for arrays. Responses with `sms_status: "ok"` are marked *Sent*; point the gateway's
  delivery-report (DLR) URL to `POST /api/sms/dlr` to receive *Delivered / Failed* updates.

Bangla Unicode messages are sent as-is (both gateways support Unicode); segment counting (70 chars for Bangla,
160 for GSM-7) is done by the frontend.

## Connect the frontend

1. Start this server, open the web app and click the **Local storage** badge (or the gear icon) → *Backend connection*.
2. Enter `http://localhost:4000/api` and press **Connect**. The app verifies `/api/health`, loads the server data
   (or pushes the local data if the server is empty) and switches every save to the API.
3. Live SMS sending and balance checks now go through the server. Use **Use local storage** to disconnect.

> If the web app is served over HTTPS the API must also be HTTPS (browser mixed-content rules).
