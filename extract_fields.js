const { PDFDocument } = require('pdf-lib');
const fs = require('fs/promises');

async function extractFields(inputPdfPath, outputJsonPath) {
  try {
    const pdfBytes = await fs.readFile(inputPdfPath);
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const form = pdfDoc.getForm();
    const fields = form.getFields();

    const fieldData = {};
    for (const field of fields) {
      const name = field.getName();
      const type = field.constructor.name; // e.g. PDFTextField, PDFCheckBox, etc.
      
      // Let's create an object containing the type and the value placeholder
      fieldData[name] = {
        type: type.replace('PDF', ''),
        value: ""
      };
    }

    await fs.writeFile(outputJsonPath, JSON.stringify(fieldData, null, 2));
    console.log(`Successfully extracted ${fields.length} fields to ${outputJsonPath}`);
  } catch (error) {
    console.error("Error extracting fields:", error);
  }
}

const args = process.argv.slice(2);
if (args.length < 2) {
  console.log("Usage: node extract_fields.js <input.pdf> <output.json>");
  process.exit(1);
}

extractFields(args[0], args[1]);
