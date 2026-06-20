const express = require('express');
const multer = require('multer');
const { PDFDocument } = require('pdf-lib');

const app = express();
// Configure multer to store files in memory
const upload = multer({ storage: multer.memoryStorage() });

// Add CORS headers to allow requests from Power Automate
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  next();
});

// Endpoint to extract fields from a PDF
app.post('/api/extract', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Missing 'pdf' file in request" });
    }

    const pdfBytes = req.file.buffer;
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const form = pdfDoc.getForm();
    const fields = form.getFields();

    const fieldData = {};
    for (const field of fields) {
      const name = field.getName();
      const type = field.constructor.name.replace('PDF', '');
      
      fieldData[name] = {
        type: type,
        value: ""
      };
    }

    res.json(fieldData);
  } catch (error) {
    console.error("Error extracting fields:", error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint to fill fields in a PDF
// Expects 'pdf' file and 'data' text field (containing JSON string)
// Or 'pdf' file and 'json' file
app.post('/api/fill', upload.fields([{ name: 'pdf', maxCount: 1 }, { name: 'json', maxCount: 1 }]), async (req, res) => {
  try {
    if (!req.files || !req.files['pdf']) {
      return res.status(400).json({ error: "Missing 'pdf' file in request" });
    }

    const pdfBytes = req.files['pdf'][0].buffer;
    
    // Get JSON data either from 'json' file upload or 'data' text field
    let jsonDataString;
    if (req.files['json']) {
      jsonDataString = req.files['json'][0].buffer.toString('utf8');
    } else if (req.body.data) {
      jsonDataString = req.body.data;
    } else {
      return res.status(400).json({ error: "Missing 'json' file or 'data' text field" });
    }

    const fieldData = JSON.parse(jsonDataString);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const form = pdfDoc.getForm();

    for (const [name, data] of Object.entries(fieldData)) {
      try {
        const field = form.getField(name);
        if (!field) continue;

        const value = data.value;
        if (value === undefined || value === null || value === "") continue;
        
        const type = data.type;
        if (type === 'TextField') {
          field.setText(value.toString());
        } else if (type === 'CheckBox') {
          if (value === true || value === 'true' || value === 'Yes') {
            field.check();
          } else {
            field.uncheck();
          }
        } else if (type === 'RadioGroup' || type === 'Dropdown') {
          field.select(value);
        }
      } catch (err) {
        console.warn(`Could not set field ${name}: ${err.message}`);
      }
    }

    const pdfBytesOut = await pdfDoc.save();
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=Filled_Form.pdf');
    res.send(Buffer.from(pdfBytesOut));
  } catch (error) {
    console.error("Error filling fields:", error);
    res.status(500).json({ error: error.message });
  }
});

// A basic root route to confirm API is running
app.get('/', (req, res) => {
  res.json({ status: "PDF Tools API is running!" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
