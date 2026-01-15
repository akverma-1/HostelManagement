// DOM Elements
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');

// Event Listeners for Navigation
loginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    loginBtn.classList.add('active');
    registerBtn.classList.remove('active');
});

registerBtn.addEventListener('click', (e) => {
    e.preventDefault();
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
    registerBtn.classList.add('active');
    loginBtn.classList.remove('active');
});

// Form Submission Handlers
document.getElementById('login').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;

    try {
        // TODO: Implement actual API call
        const response = await mockLoginAPI({ email, password });
        if (response.success) {
            alert('Login successful!');
            // TODO: Redirect to dashboard
        } else {
            alert('Login failed: ' + response.message);
        }
    } catch (error) {
        alert('An error occurred during login.');
        console.error('Login error:', error);
    }
});

document.getElementById('register').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const fullName = document.getElementById('fullName').value;
    const email = document.getElementById('registerEmail').value;
    const roomNumber = document.getElementById('roomNumber').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (password !== confirmPassword) {
        alert('Passwords do not match!');
        return;
    }

    try {
        // TODO: Implement actual API call
        const response = await mockRegisterAPI({
            fullName,
            email,
            roomNumber,
            password
        });
        
        if (response.success) {
            alert('Registration successful! Please login.');
            // Switch to login form
            loginBtn.click();
        } else {
            alert('Registration failed: ' + response.message);
        }
    } catch (error) {
        alert('An error occurred during registration.');
        console.error('Registration error:', error);
    }
});

// Mock API functions (to be replaced with actual API calls)
async function mockLoginAPI(credentials) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock validation
    if (credentials.email && credentials.password) {
        return {
            success: true,
            message: 'Login successful'
        };
    }
    
    return {
        success: false,
        message: 'Invalid credentials'
    };
}

async function mockRegisterAPI(userData) {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Mock validation
    if (userData.email && userData.password && userData.fullName && userData.roomNumber) {
        return {
            success: true,
            message: 'Registration successful'
        };
    }
    
    return {
        success: false,
        message: 'Invalid user data'
    };
} 