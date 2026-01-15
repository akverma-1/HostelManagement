const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const path = require('path');
const PDFDocument = require('pdfkit');
const { createCanvas } = require('canvas');
const Chart = require('chart.js/auto');

const app = express();
const PORT =3008;

// Middleware
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));

// Add logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/hostel_complaints', {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => {
    console.log('Connected to MongoDB successfully');
})
.catch((err) => {
    console.error('MongoDB connection error:', err);
});

// Complaint Schema
const complaintSchema = new mongoose.Schema({
    name: String,
    reg_no: String,
    roll_no: String,
    mob_no: String,
    building: String,
    room_no: String,
    issue: String,
    status: {
        type: String,
        default: 'Pending'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Complaint = mongoose.model('Complaint', complaintSchema);

// Routes
app.get('/', (req, res) => {
    res.redirect('/landing.html');
});

app.post('/post', async (req, res) => {
    console.log('Received complaint data:', req.body);
    try {
        // Convert 'Name' to 'name' in the request body
        const complaintData = {
            ...req.body,
            name: req.body.Name  // Map 'Name' to 'name'
        };
        delete complaintData.Name;  // Remove the original 'Name' field
        
        const complaint = new Complaint(complaintData);
        await complaint.save();
        console.log('Complaint saved successfully:', complaint);
        res.status(200).json({ 
            success: true, 
            message: 'Complaint registered successfully',
            complaintId: complaint._id
        });
    } catch (error) {
        console.error('Error saving complaint:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error registering complaint'
        });
    }
});

// Get all complaints for dashboard
app.get('/complaints', async (req, res) => {
    try {
        const complaints = await Complaint.find().sort({ createdAt: -1 });
        res.json(complaints);
    } catch (error) {
        console.error('Error fetching complaints:', error);
        res.status(500).json({ message: 'Error fetching complaints' });
    }
});

// Update complaint status
app.put('/complaints/:id', async (req, res) => {
    try {
        const complaint = await Complaint.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true }
        );
        res.json(complaint);
    } catch (error) {
        console.error('Error updating complaint:', error);
        res.status(500).json({ message: 'Error updating complaint' });
    }
});

// Add PDF generation route
app.get('/generate-report', async (req, res) => {
    try {
        // Fetch the last 10 complaints
        const complaints = await Complaint.find()
            .sort({ createdAt: -1 })
            .limit(10);

        // Calculate statistics for pie chart
        const pendingCount = complaints.filter(c => c.status === 'Pending').length;
        const resolvedCount = complaints.filter(c => c.status === 'Resolved').length;
        const processingCount = complaints.filter(c => c.status === 'Processing').length;

        // Create pie chart
        const canvas = createCanvas(400, 400);
        const ctx = canvas.getContext('2d');
        
        const chart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['Pending', 'Processing', 'Resolved'],
                datasets: [{
                    data: [pendingCount, processingCount, resolvedCount],
                    backgroundColor: ['#fbbf24', '#3b82f6', '#10b981'],
                }]
            },
            options: {
                plugins: {
                    legend: {
                        display: true,
                        position: 'bottom',
                        labels: {
                            color: '#000000',
                            font: {
                                size: 12
                            }
                        }
                    }
                }
            }
        });

        // Create a new PDF document
        const doc = new PDFDocument();
        
        // Set response headers for PDF download
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=complaints-report.pdf');
        
        // Pipe the PDF document to the response
        doc.pipe(res);

        // Add content to PDF
        doc.fontSize(20).text('Hostel Complaints Report', { align: 'center' });
        doc.moveDown();
        doc.fontSize(12).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'right' });
        doc.moveDown();

        // Add pie chart
        doc.fontSize(16).text('Complaint Status Distribution', { align: 'center' });
        doc.moveDown();
        
        // Convert chart to image buffer and add to PDF
        const chartImage = canvas.toBuffer('image/png');
        doc.image(chartImage, {
            fit: [400, 400],
            align: 'center'
        });
        doc.moveDown(2);

        // Add complaints table headers
        doc.fontSize(14).text('Recent Complaints:', { underline: true });
        doc.moveDown();

        // Add each complaint to the PDF
        complaints.forEach((complaint, index) => {
            doc.fontSize(12).text(`${index + 1}. Complaint Details:`, { underline: true });
            doc.fontSize(10)
               .text(`Name: ${complaint.name}`)
               .text(`Registration No: ${complaint.reg_no}`)
               .text(`Room: ${complaint.building} - ${complaint.room_no}`)
               .text(`Issue: ${complaint.issue}`)
               .text(`Status: ${complaint.status}`)
               .text(`Date: ${new Date(complaint.createdAt).toLocaleDateString()}`);
            doc.moveDown();
        });

        // Add summary
        doc.moveDown();
        doc.fontSize(12).text('Summary:', { underline: true });
        
        doc.fontSize(10)
           .text(`Total Complaints: ${complaints.length}`)
           .text(`Pending: ${pendingCount}`)
           .text(`Processing: ${processingCount}`)
           .text(`Resolved: ${resolvedCount}`);

        // Add percentage calculations
        const total = complaints.length;
        doc.moveDown()
           .fontSize(10)
           .text('Status Distribution:', { underline: true })
           .text(`Pending: ${((pendingCount/total) * 100).toFixed(1)}%`)
           .text(`Processing: ${((processingCount/total) * 100).toFixed(1)}%`)
           .text(`Resolved: ${((resolvedCount/total) * 100).toFixed(1)}%`);

        // Finalize the PDF
        doc.end();

    } catch (error) {
        console.error('Error generating report:', error);
        res.status(500).json({ message: 'Error generating report' });
    }
});

// Add route to fetch complaint by ID
app.get('/track-complaint/:id', async (req, res) => {
    try {
        let complaintId = req.params.id;
        console.log('Received tracking request for ID:', complaintId);
        
        // Clean up the ID - remove any non-alphanumeric characters
        complaintId = complaintId.replace(/[^a-zA-Z0-9]/g, '');
        console.log('Cleaned complaint ID:', complaintId);

        // Validate MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(complaintId)) {
            console.log('Invalid complaint ID format:', complaintId);
            return res.status(400).json({ 
                success: false, 
                message: 'Invalid complaint ID format' 
            });
        }

        // Find complaint by ID
        const complaint = await Complaint.findById(complaintId);
        console.log('Database query result:', complaint);
        
        if (!complaint) {
            console.log('Complaint not found for ID:', complaintId);
            return res.status(404).json({ 
                success: false, 
                message: 'Complaint not found' 
            });
        }

        // Format the response
        const response = {
            success: true,
            complaint: {
                id: complaint._id,
                name: complaint.name,
                reg_no: complaint.reg_no,
                roll_no: complaint.roll_no,
                building: complaint.building,
                room_no: complaint.room_no,
                issue: complaint.issue,
                status: complaint.status,
                createdAt: complaint.createdAt,
                timeline: [
                    {
                        date: new Date(complaint.createdAt).toLocaleString(),
                        content: 'Complaint registered in the system'
                    }
                ]
            }
        };

        // Add status-based timeline events
        if (complaint.status === 'Processing') {
            response.complaint.timeline.push({
                date: new Date(complaint.createdAt + 24*60*60*1000).toLocaleString(),
                content: 'Complaint under review by maintenance team'
            });
        } else if (complaint.status === 'Resolved') {
            response.complaint.timeline.push({
                date: new Date(complaint.createdAt + 24*60*60*1000).toLocaleString(),
                content: 'Complaint under review by maintenance team'
            }, {
                date: new Date(complaint.createdAt + 48*60*60*1000).toLocaleString(),
                content: 'Issue has been resolved'
            });
        }

        console.log('Sending successful response');
        res.json(response);
    } catch (error) {
        console.error('Error processing tracking request:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Error fetching complaint details' 
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({ message: 'Internal server error' });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`You can access the application at:`);
    console.log(`- http://localhost:${PORT}/index.html (for submitting complaints)`);
    console.log(`- http://localhost:${PORT}/dashboard.html (for viewing complaints)`);
}); 