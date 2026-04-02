const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const localUsers = new Map();

const getActiveUser = (req) => {
    if (req.user) {
        return {
            email: req.user.email,
            name: req.user.displayName || req.user.given_name || req.user.email,
            provider: 'google'
        };
    }

    if (req.session.localUser) {
        return {
            email: req.session.localUser.email,
            name: req.session.localUser.username,
            provider: 'local'
        };
    }

    return null;
};

const loadLogin = (req, res) => {
    res.sendFile(path.join(projectRoot, 'login.html'));
};

const loadSignup = (req, res) => {
    res.sendFile(path.join(projectRoot, 'signup.html'));
};

const signupUser = (req, res) => {
    const username = (req.body.username || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    const confirmPassword = req.body.confirmPassword || '';
    const usernameKey = username.toLowerCase();

    if (!username || !email || !password || !confirmPassword) {
        return res.status(400).send("All signup fields are required. <a href='/signup'>Go back</a>");
    }

    if (password !== confirmPassword) {
        return res.status(400).send("Passwords do not match. <a href='/signup'>Go back</a>");
    }

    if (localUsers.has(usernameKey)) {
        return res.status(409).send("Username already exists. <a href='/signup'>Go back</a>");
    }

    const emailInUse = Array.from(localUsers.values()).some((user) => user.email === email);
    if (emailInUse) {
        return res.status(409).send("Email already exists. <a href='/signup'>Go back</a>");
    }

    localUsers.set(usernameKey, { username, email, password });
    req.session.localUser = { username, email };

    res.redirect('/success');
};

const loginUser = (req, res) => {
    const username = (req.body.username || '').trim();
    const password = req.body.password || '';
    const user = localUsers.get(username.toLowerCase());

    if (!username || !password) {
        return res.status(400).send("Username and password are required. <a href='/login'>Go back</a>");
    }

    if (!user || user.password !== password) {
        return res.status(401).send("Invalid username or password. <a href='/login'>Go back</a>");
    }

    req.session.localUser = { username: user.username, email: user.email };
    res.redirect('/success');
};

const successGoogleLogin = (req, res) => {
    const activeUser = getActiveUser(req);

    if (!activeUser) {
        return res.redirect('/failure');
    }

    res.send(
        `Welcome ${activeUser.name} (${activeUser.email}) via ${activeUser.provider}. <a href='/logout'>Logout</a>`
    );
};

const failureGoogleLogin = (req, res) => {
    res.status(401).send("Authentication failed. <a href='/login'>Back to login</a>");
};

const logoutUser = (req, res) => {
    req.session.localUser = null;

    if (req.logout) {
        req.logout(() => {
            req.session.destroy(() => {
                res.redirect('/login');
            });
        });
        return;
    }

    req.session.destroy(() => {
        res.redirect('/login');
    });
};

module.exports = {
    loadLogin,
    loadSignup,
    signupUser,
    loginUser,
    successGoogleLogin,
    failureGoogleLogin,
    logoutUser
};
