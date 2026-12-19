// 1. Initialize Supabase
const SUPABASE_URL = 'https://hpggjfdvepzqvptfjntt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WvOeTZLzcRBX8bPpcCgg7w_4zIaoKSI'; // Paste your key here
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 2. Navigation Logic
function showSection(sectionId) {
    document.querySelectorAll('.admin-section').forEach(sec => sec.classList.remove('active'));
    document.querySelectorAll('.sidebar nav a').forEach(link => link.classList.remove('active'));
    
    document.getElementById(sectionId).classList.add('active');
    const activeLink = Array.from(document.querySelectorAll('.sidebar nav a')).find(a => a.getAttribute('onclick').includes(sectionId));
    if(activeLink) activeLink.classList.add('active');

    if(sectionId === 'dashboard') loadAnalytics();
    if(sectionId === 'articles') loadAllArticles();
}

// 3. Handle Article Upload
document.getElementById('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const title = document.getElementById('article-title').value;
    const category = document.getElementById('article-category').value;
    const content = document.getElementById('article-content').value;
    const imageFile = document.getElementById('article-image').files[0];
    const statusMsg = document.getElementById('upload-status');

    statusMsg.textContent = "Uploading image...";
    statusMsg.style.color = "blue";

    try {
        // Upload Image to Storage Bucket
        const fileName = `${Date.now()}_${imageFile.name}`;
        const { data: imageData, error: uploadError } = await supabase.storage
            .from('blog-images') // Make sure this bucket exists in Supabase Storage
            .upload(fileName, imageFile);
        
        if (uploadError) throw uploadError;
        
        // Get Public URL
        const { data: urlData } = supabase.storage.from('blog-images').getPublicUrl(fileName);
        const imageUrl = urlData.publicUrl;

        // Insert into Database Table
        const { error: dbError } = await supabase
            .from('articles') // Make sure this table exists in Supabase Table Editor
            .insert([{ 
                title: title, 
                category: category, 
                content: content, 
                image_url: imageUrl,
                views: 0, 
                created_at: new Date()
            }]);

        if (dbError) throw dbError;

        statusMsg.textContent = "Article Published Successfully!";
        statusMsg.style.color = "green";
        document.getElementById('upload-form').reset();
        
    } catch (err) {
        console.error(err);
        statusMsg.textContent = "Error: " + err.message;
        statusMsg.style.color = "red";
    }
});

// 4. Load Analytics (Most/Least Viewed)
async function loadAnalytics() {
    // Total Views
    const { data: allArticles } = await supabase.from('articles').select('views');
    const totalViews = allArticles.reduce((acc, curr) => acc + (curr.views || 0), 0);
    document.getElementById('total-views').textContent = totalViews.toLocaleString();
    document.getElementById('total-articles').textContent = allArticles.length;

    // Most Viewed (Top 5)
    const { data: mostViewed } = await supabase.from('articles').select('title, views').order('views', { ascending: false }).limit(5);
    const mostTable = document.querySelector('#most-viewed-table tbody');
    mostTable.innerHTML = '';
    mostViewed.forEach(article => {
        mostTable.innerHTML += `<tr><td>${article.title}</td><td>${article.views}</td></tr>`;
    });

    // Least Viewed (Bottom 5)
    const { data: leastViewed } = await supabase.from('articles').select('title, views').order('views', { ascending: true }).limit(5);
    const leastTable = document.querySelector('#least-viewed-table tbody');
    leastTable.innerHTML = '';
    leastViewed.forEach(article => {
        leastTable.innerHTML += `<tr><td>${article.title}</td><td>${article.views}</td></tr>`;
    });
}

// 5. Load All Articles for Management
async function loadAllArticles() {
    const { data } = await supabase.from('articles').select('*').order('created_at', { ascending: false });
    const tbody = document.querySelector('#all-articles-table tbody');
    tbody.innerHTML = '';

    data.forEach(post => {
        const row = `
            <tr>
                <td>${post.title}</td>
                <td><span class="tag">${post.category}</span></td>
                <td>${new Date(post.created_at).toLocaleDateString()}</td>
                <td>${post.views}</td>
                <td><button class="delete-btn" onclick="deleteArticle(${post.id})"><i class="fas fa-trash"></i></button></td>
            </tr>
        `;
        tbody.innerHTML += row;
    });
}

// 6. Delete Article
async function deleteArticle(id) {
    if(!confirm("Are you sure you want to delete this article?")) return;
    const { error } = await supabase.from('articles').delete().eq('id', id);
    if (!error) loadAllArticles();
}

// Initial Load
loadAnalytics();
