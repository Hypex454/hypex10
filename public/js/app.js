document.addEventListener('DOMContentLoaded', async () => {
  // Verificar se há termo de busca na URL
  const urlParams = new URLSearchParams(window.location.search);
  const searchQuery = urlParams.get('search');
  
  if (searchQuery) {
    // Se houver termo de busca, realizar a busca
    document.getElementById('search-input').value = searchQuery;
    // Redirecionar para a página de pesquisa
    window.location.href = `/pages/pesquisa.html?q=${encodeURIComponent(searchQuery)}`;
  } else {
    await loadProductsFromAPI();
  }
  
  // Aplicar fundo do site com base no dispositivo
  if (typeof applySiteBackground === 'function') {
    applySiteBackground();
  }
  
  // Adicionar evento de pesquisa ao botão de busca
  const searchButton = document.getElementById('search-button');
  const searchInput = document.getElementById('search-input');
  
  if (searchButton && searchInput) {
    // Pesquisar ao clicar no botão
    searchButton.addEventListener('click', () => {
      const query = searchInput.value.trim();
      if (query) {
        window.location.href = `/pages/pesquisa.html?q=${encodeURIComponent(query)}`;
      }
    });
    
    // Pesquisar ao pressionar Enter
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const query = searchInput.value.trim();
        if (query) {
          window.location.href = `/pages/pesquisa.html?q=${encodeURIComponent(query)}`;
        }
      }
    });
  }
});

// Função para carregar produtos da API
async function loadProductsFromAPI() {
  try {
    const productsGrid = document.getElementById('product-list');
    const produtosTitle = document.getElementById('produtos-title');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '<div class="loading">Carregando produtos...</div>';
    
    // Primeiro, tentar carregar produtos configurados como tendências
    const settingsResponse = await fetch('/api/site-settings');
    let products = [];
    let trendingTitle = 'TENDENCIAS';
    
    if (settingsResponse.ok) {
      const settingsData = await settingsResponse.json();
      
      // Atualizar o título da seção de tendências
      const titleSetting = settingsData.settings?.trending_title;
      if (titleSetting?.value) {
        trendingTitle = titleSetting.value;
        if (produtosTitle) {
          produtosTitle.textContent = trendingTitle;
        }
      }
      
      const trendingSetting = settingsData.settings?.trending_products;
      
      if (trendingSetting?.value) {
        try {
          const trendingProductIds = JSON.parse(trendingSetting.value);
          
          if (Array.isArray(trendingProductIds) && trendingProductIds.length > 0) {
            // Carregar produtos específicos configurados como tendências
            const productPromises = trendingProductIds.map(id => 
              fetch(`/api/products/${id}`).then(res => res.json())
            );
            
            const productResults = await Promise.all(productPromises);
            products = productResults
              .filter(result => result.product && result.product.is_active !== false)
              .map(result => result.product);
          }
        } catch (e) {
          console.error('Erro ao carregar produtos em tendências:', e);
        }
      }
    }
    
    // Se não houver produtos configurados como tendências, carregar produtos padrão
    if (products.length === 0) {
      const response = await fetch('/api/products?limit=12&sort=newest');
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || 'Erro ao carregar produtos');
      }
      
      products = data.products;
    }
    
    // Renderizar produtos
    renderProducts(products);
    
    // Carregar e renderizar seções personalizadas
    loadCustomSections();
  } catch (error) {
    console.error('Erro ao carregar produtos:', error);
    const productsGrid = document.getElementById('product-list');
    if (productsGrid) {
      productsGrid.innerHTML = `
        <div class="error-message">
          Ocorreu um erro ao carregar os produtos. Por favor, tente novamente.
        </div>
      `;
    }
  }
}

// Função para carregar e renderizar seções personalizadas
async function loadCustomSections() {
  try {
    const response = await fetch('/api/site-settings/custom-sections');
    
    if (!response.ok) {
      console.warn('Não foi possível carregar seções personalizadas');
      return;
    }
    
    const data = await response.json();
    const sections = data.sections || [];
    
    if (sections.length === 0) {
      return; // Não há seções personalizadas para exibir
    }
    
    // Obter a seção de produtos principal
    const produtosSection = document.getElementById('produtos');
    if (!produtosSection) return;
    
    // Para cada seção personalizada, criar e inserir na página
    for (const section of sections) {
      if (!section.title || !section.products || section.products.length === 0) {
        continue; // Pular seções inválidas
      }
      
      // Criar elemento para a seção
      const sectionElement = document.createElement('section');
      sectionElement.className = 'custom-section';
      sectionElement.setAttribute('aria-labelledby', `section-title-${section.id || Math.random()}`);
      
      // Criar cabeçalho da seção
      const headerElement = document.createElement('div');
      headerElement.className = 'section-header';
      
      const titleElement = document.createElement('h2');
      titleElement.id = `section-title-${section.id || Math.random()}`;
      titleElement.style.color = 'white';
      titleElement.textContent = section.title;
      
      headerElement.appendChild(titleElement);
      sectionElement.appendChild(headerElement);
      
      // Se houver descrição, adicioná-la
      if (section.description) {
        const descElement = document.createElement('p');
        descElement.style.color = 'white';
        descElement.style.marginBottom = '1rem';
        descElement.textContent = section.description;
        sectionElement.appendChild(descElement);
      }
      
      // Criar grid para os produtos
      const productsGrid = document.createElement('div');
      productsGrid.id = `custom-products-${section.id || Math.random()}`;
      productsGrid.className = 'products-grid';
      sectionElement.appendChild(productsGrid);
      
      // Inserir a seção após a seção principal de produtos
      produtosSection.parentNode.insertBefore(sectionElement, produtosSection.nextSibling);
      
      // Carregar e renderizar os produtos da seção
      await renderCustomSectionProducts(section.products, productsGrid);
    }
  } catch (error) {
    console.error('Erro ao carregar seções personalizadas:', error);
  }
}

// Função para renderizar produtos de uma seção personalizada
async function renderCustomSectionProducts(productIds, container) {
  try {
    // Carregar produtos específicos
    const productPromises = productIds.map(id => 
      fetch(`/api/products/${id}`).then(res => res.json())
    );
    
    const productResults = await Promise.all(productPromises);
    const products = productResults
      .filter(result => result.product && result.product.is_active !== false)
      .map(result => result.product);
    
    // Renderizar produtos no container
    container.innerHTML = products.map(product => {
      // Calcular porcentagem de desconto
      let discountPercentage = 0;
      if (product.original_price && product.original_price > product.price) {
        discountPercentage = Math.round(((product.original_price - product.price) / product.original_price) * 100);
      }
      
      // Formatar tamanhos
      let sizesText = '';
      if (product.sizes && Array.isArray(product.sizes) && product.sizes.length > 0) {
        sizesText = product.sizes.join(', ');
      } else if (product.variations && Array.isArray(product.variations) && product.variations.length > 0) {
        // Coletar tamanhos únicos das variações
        const allSizes = [];
        product.variations.forEach(variation => {
          if (variation.sizes && Array.isArray(variation.sizes)) {
            allSizes.push(...variation.sizes);
          } else if (variation.size) {
            allSizes.push(variation.size);
          }
        });
        const uniqueSizes = [...new Set(allSizes)];
        if (uniqueSizes.length > 0) {
          sizesText = uniqueSizes.join(', ');
        }
      }
      
      return `
        <div class="product-card" data-product-id="${product.id}">
          <div class="product-image">
            <img src="${product.image || product.images?.[0] || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="400"%3E%3Crect fill="%23f8f9fa" width="300" height="400"/%3E%3C/svg%3E'}" alt="${product.name}">
            ${product.variations && Array.isArray(product.variations) && product.variations.length > 0 ? `
              <div class="variations-badge" style="position: absolute; top: 10px; left: 10px; background: #ff0000; color: #ffffff; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; z-index: 2;">
                Várias opções
              </div>
            ` : ''}
            ${discountPercentage > 0 ? `
              <div class="discount-badge" style="position: absolute; top: 10px; right: 10px; background: #ff0000; color: #ffffff; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; z-index: 2;">
                -${discountPercentage}%
              </div>
            ` : ''}
          </div>
          <div class="product-info">
            <h3>${product.name}</h3>
            <div class="product-price">
              ${product.original_price && product.original_price > product.price ? `
                <span class="original-price">R$ ${product.original_price.toFixed(2)}</span>
              ` : ''}
              <span class="current-price">R$ ${product.price.toFixed(2)}</span>
            </div>
            ${sizesText ? `
              <div class="product-sizes" style="margin-top: 5px; font-size: 0.8rem; color: #ffffff;">
                Tamanhos: ${sizesText}
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
    
    // Adicionar event listeners para os cards de produto
    container.querySelectorAll('.product-card').forEach(card => {
      card.addEventListener('click', (e) => {
        const productId = card.dataset.productId;
        window.location.href = `/pages/product.html?id=${productId}`;
      });
    });
  } catch (error) {
    console.error('Erro ao renderizar produtos da seção personalizada:', error);
    container.innerHTML = `
      <div class="error-message">
        Ocorreu um erro ao carregar os produtos desta seção.
      </div>
    `;
  }
}

// Função para renderizar produtos
function renderProducts(products) {
  const productsGrid = document.getElementById('product-list');
  if (!productsGrid) return;
  
  if (!products || products.length === 0) {
    productsGrid.innerHTML = `
      <div class="no-products">
        Nenhum produto encontrado.
      </div>
    `;
    return;
  }
  
  productsGrid.innerHTML = products.map(product => {
    // Calcular porcentagem de desconto
    let discountPercentage = 0;
    if (product.original_price && product.original_price > product.price) {
      discountPercentage = Math.round(((product.original_price - product.price) / product.original_price) * 100);
    }
    
    // Formatar tamanhos
    let sizesText = '';
    if (product.sizes && Array.isArray(product.sizes) && product.sizes.length > 0) {
      sizesText = product.sizes.join(', ');
    } else if (product.variations && Array.isArray(product.variations) && product.variations.length > 0) {
      // Coletar tamanhos únicos das variações
      const allSizes = [];
      product.variations.forEach(variation => {
        if (variation.sizes && Array.isArray(variation.sizes)) {
          allSizes.push(...variation.sizes);
        } else if (variation.size) {
          allSizes.push(variation.size);
        }
      });
      const uniqueSizes = [...new Set(allSizes)];
      if (uniqueSizes.length > 0) {
        sizesText = uniqueSizes.join(', ');
      }
    }
    
    return `
      <div class="product-card" data-product-id="${product.id}">
        <div class="product-image">
          <img src="${product.image || product.images?.[0] || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="300" height="400"%3E%3Crect fill="%23f8f9fa" width="300" height="400"/%3E%3C/svg%3E'}" alt="${product.name}">
          ${product.variations && Array.isArray(product.variations) && product.variations.length > 0 ? `
            <div class="variations-badge" style="position: absolute; top: 10px; left: 10px; background: #ff0000; color: #ffffff; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; z-index: 2;">
              Várias opções
            </div>
          ` : ''}
          ${discountPercentage > 0 ? `
            <div class="discount-badge" style="position: absolute; top: 10px; right: 10px; background: #ff0000; color: #ffffff; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; z-index: 2;">
              -${discountPercentage}%
            </div>
          ` : ''}
        </div>
        <div class="product-info">
          <h3>${product.name}</h3>
          <div class="product-price">
            ${product.original_price && product.original_price > product.price ? `
              <span class="original-price">R$ ${product.original_price.toFixed(2)}</span>
            ` : ''}
            <span class="current-price">R$ ${product.price.toFixed(2)}</span>
          </div>
          ${sizesText ? `
            <div class="product-sizes" style="margin-top: 5px; font-size: 0.8rem; color: #ffffff;">
              Tamanhos: ${sizesText}
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');
  
  // Adicionar event listeners para os cards de produto
  document.querySelectorAll('.product-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const productId = card.dataset.productId;
      window.location.href = `/pages/product.html?id=${productId}`;
    });
  });
}