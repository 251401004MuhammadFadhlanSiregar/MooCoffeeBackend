document.addEventListener('DOMContentLoaded', function() {
  const cartList = document.getElementById('cart-list');
  const totalAmountEl = document.getElementById('total-amount');
  const changeAmountEl = document.getElementById('change-amount');
  const paidAmountInput = document.getElementById('paid-amount');
  const paymentMethodSelect = document.getElementById('payment-method');
  const cashInputGroup = document.getElementById('cash-input-group');
  const formDataInput = document.getElementById('form_data');
  const btnClear = document.querySelector('.btn-clear');
  const menuItems = document.querySelectorAll('.menu-item');

  let cart = [];

  function formatRp(num) {
    return 'Rp ' + num.toLocaleString('id-ID');
  }

  function updateCart() {
    if (cart.length === 0) {
      cartList.innerHTML = '<p class="empty-msg">Keranjang kosong</p>';
    } else {
      cartList.innerHTML = cart.map((item, index) => `
        <div class="cart-item">
          <div class="cart-item-info">
            <span class="cart-item-name">${item.name}</span>
            <span class="cart-item-price">${formatRp(item.price)} x ${item.qty}</span>
          </div>
          <div class="cart-item-actions">
            <button type="button" class="btn-qty" data-index="${index}" data-delta="-1">-</button>
            <button type="button" class="btn-qty" data-index="${index}" data-delta="1">+</button>
          </div>
        </div>
      `).join('');
    }

    const total = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    totalAmountEl.textContent = formatRp(total);
    formDataInput.value = JSON.stringify(cart);
    updateChange();
  }

  function updateChange() {
    const total = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
    const paid = parseInt(paidAmountInput.value) || 0;
    const change = Math.max(0, paid - total);
    changeAmountEl.textContent = formatRp(change);
  }

  function togglePaymentMethod() {
    if (paymentMethodSelect.value === 'tunai') {
      cashInputGroup.style.display = 'block';
      paidAmountInput.required = true;
    } else {
      cashInputGroup.style.display = 'none';
      paidAmountInput.required = false;
      paidAmountInput.value = '';
    }
    updateChange();
  }

  // Event Listeners
  menuItems.forEach(item => {
    item.querySelector('.btn-add').addEventListener('click', () => {
      const id = item.dataset.id;
      const name = item.dataset.name;
      const price = parseInt(item.dataset.price);

      const existing = cart.find(i => i.itemId === id);
      if (existing) {
        existing.qty++;
      } else {
        cart.push({ itemId: id, name, price, qty: 1 });
      }
      updateCart();
    });
  });

  cartList.addEventListener('click', (e) => {
    if (e.target.classList.contains('btn-qty')) {
      const index = parseInt(e.target.dataset.index);
      const delta = parseInt(e.target.dataset.delta);
      cart[index].qty += delta;
      if (cart[index].qty <= 0) {
        cart.splice(index, 1);
      }
      updateCart();
    }
  });

  btnClear.addEventListener('click', () => {
    if (confirm('Kosongkan keranjang?')) {
      cart = [];
      updateCart();
    }
  });

  paidAmountInput.addEventListener('input', updateChange);
  paymentMethodSelect.addEventListener('change', togglePaymentMethod);

  // Initial state
  togglePaymentMethod();
  updateCart();
});
