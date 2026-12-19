// 1. Initialize Supabase
const SUPABASE_URL = 'https://hpggjfdvepzqvptfjntt.supabase.co';
const SUPABASE_KEY = 'sb_publishable_WvOeTZLzcRBX8bPpcCgg7w_4zIaoKSI'; // Your Publishable Key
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

// 3. Handle Article Upload with Progress Feedback
document.getElementById('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const title = document.getElementById('article-title').value;
    const category = document.getElementById('article-category').value;
    const content = document.getElementById('article-content').value;
    const imageFile = document.getElementById('article-image').files[0];
    const statusMsg = document.getElementById('upload-status');
    const btn = document.querySelector('.btn-publish');

    if (!imageFile) {
        statusMsg.textContent = "Please select an image.";
        statusMsg.style.color = "red";
        return;
    }

    btn.disabled = true;
    btn.textContent = "Uploading...";
    statusMsg.textContent = "Processing image...";
    statusMsg.style.color = "#0085FF";

    try {
        // Upload Image
        const fileName = `${Date.now()}_${imageFile.name.replace(/\s/g, '_')}`;
        const { data: imageData, error: uploadError } = await supabase.storage
            .from('blog-images')
            .upload(fileName, imageFile);
        
        if (uploadError) throw uploadError;
        
        // Get Public URL
        const { data: urlData } = supabase.storage.from('blog-images').getPublicUrl(fileName);
        const imageUrl = urlData.publicUrl;

        // Insert into Database
        const { error: dbError } = await supabase
            .from('articles')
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
    } finally {
        btn.disabled = false;
        btn.textContent = "Publish Article";
    }
});

// 4. Advanced Analytics Loader
async function loadAnalytics() {
    // Fetch all articles for calculation
    const { data: allArticles, error } = await supabase.from('articles').select('*');
    
    if (error) {
        console.error("Analytics Error:", error);
        return;
    }

    // Total Views
    const totalViews = allArticles.reduce((acc, curr) => acc + (curr.views || 0), 0);
    document.getElementById('total-views').textContent = totalViews.toLocaleString();
    document.getElementById('total-articles').textContent = allArticles.length;

    // Top Category Calculation
    const categories = {};
    allArticles.forEach(article => {
        categories[article.category] = (categories[article.category] || 0) + 1;
    });
    const topCat = Object.keys(categories).reduce((a, b) => categories[a] > categories[b] ? a : b, '-');
    document.getElementById('top-category').textContent = topCat;

    // Most Viewed (Top 5)
    const sortedByViews = [...allArticles].sort((a, b) => b.views - a.views).slice(0, 5);
    const mostTable = document.querySelector('#most-viewed-table tbody');
    mostTable.innerHTML = '';
    sortedByViews.forEach(article => {
        mostTable.innerHTML += `<tr><td>${article.title}</td><td>${article.views}</td></tr>`;
    });

    // Least Viewed (Bottom 5)
    const sortedByLow = [...allArticles].sort((a, b) => a.views - b.views).slice(0, 5);
    const leastTable = document.querySelector('#least-viewed-table tbody');
    leastTable.innerHTML = '';
    sortedByLow.forEach(article => {
        leastTable.innerHTML += `<tr><td>${article.title}</td><td>${article.views}</td></tr>`;
    });
}

// 5. Load All Articles for Management
async function loadAllArticles() {
    const { data } = await supabase.from('articles').select('*').order('created_at', { ascending: false });
    const tbody = document.querySelector('#all-articles-table tbody');
    tbody.innerHTML = '';

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No articles found.</td></tr>';
        return;
    }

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
    if(!confirm("Are you sure you want to permanently delete this article?")) return;
    const { error } = await supabase.from('articles').delete().eq('id', id);
    if (!error) {
        loadAllArticles();
        loadAnalytics(); // Refresh stats
    } else {
        alert("Failed to delete: " + error.message);
    }
}

// Initial Load
loadAnalytics();
