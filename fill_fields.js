const { PDFDocument } = require('pdf-lib');
const fs = require('fs/promises');

async function fillFields(inputPdfPath, inputJsonPath, outputPdfPath) {
  try {
    const pdfBytes = await fs.readFile(inputPdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const form = pdfDoc.getForm();
    
    const jsonData = await fs.readFile(inputJsonPath, 'utf8');
    const fieldData = JSON.parse(jsonData);

    for (const [name, data] of Object.entries(fieldData)) {
      try {
        const field = form.getField(name);
        if (!field) continue;

        const value = data.value;
        if (value === undefined || value === null || value === "") continue; // Skip empty
        
        const type = data.type;
        if (type === 'TextField') {
          field.setText(value.toString());
        } else if (type === 'CheckBox') {
          if (value === true || value === 'true' || value === 'Yes') {
            field.check();
          } else {
            field.uncheck();
          }
        } else if (type === 'RadioGroup') {
          field.select(value);
        } else if (type === 'Dropdown') {
          field.select(value);
        }
      } catch (err) {
        console.warn(`Could not set field ${name}: ${err.message}`);
      }
    }

    const pdfBytesOut = await pdfDoc.save();
    await fs.writeFile(outputPdfPath, pdfBytesOut);
    console.log(`Successfully filled form and saved to ${outputPdfPath}`);
  } catch (error) {
    console.error("Error filling fields:", error);
  }
}

const args = process.argv.slice(2);
if (args.length < 3) {
  console.log("Usage: node fill_fields.js <input.pdf> <input.json> <output.pdf>");
  process.exit(1);
}

fillFields(args[0], args[1], args[2]);
