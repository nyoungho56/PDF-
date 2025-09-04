
declare const pdfjsLib: any;

/**
 * Extracts text content from a given PDF file.
 * @param file The PDF file to process.
 * @returns A promise that resolves to the extracted text as a single string.
 */
export async function extractTextFromPdf(file: File): Promise<string> {
    if (typeof pdfjsLib === 'undefined') {
        throw new Error('pdf.js library is not loaded. Please check the script tag in your HTML.');
    }
    
    // Set the worker source for pdf.js to process the file off the main thread.
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    
    // Load the PDF document from the ArrayBuffer.
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const numPages = pdf.numPages;
    const allTextPromises: Promise<string>[] = [];

    for (let i = 1; i <= numPages; i++) {
        const pagePromise = pdf.getPage(i).then(async (page: any) => {
            const textContent = await page.getTextContent();
            // Map each text item to its string content and join them with spaces.
            return textContent.items.map((item: any) => item.str).join(' ');
        });
        allTextPromises.push(pagePromise);
    }
    
    // Wait for all pages to be processed and join their text content.
    const pageTexts = await Promise.all(allTextPromises);
    
    // Join text from all pages with double newlines to represent page breaks.
    return pageTexts.join('\n\n').trim();
}
