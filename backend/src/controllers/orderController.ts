import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Order, { OrderStatus, PaymentStatus } from '../models/Order';
import Customer from '../models/Customer';
import Payment from '../models/Payment';
import Setting from '../models/Setting';
import { generateOrderNumber } from '../utils/orderNumberGenerator';
import { generateQRCodeDataUrl } from '../utils/qrGenerator';
import { generateInvoicePDFBuffer } from '../utils/pdfGenerator';

/**
 * Compute rupee discount & normalized discount metadata from subtotal and request payload.
 */
const resolveOrderDiscount = (
  subtotal: number,
  discount: any,
  discountType?: any,
  discountValue?: any
): { discountAmount: number; discountType: 'fixed' | 'percent'; discountValue: number } => {
  if (discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, Number(discountValue) || 0));
    return {
      discountAmount: Math.round((subtotal * pct) / 100),
      discountType: 'percent',
      discountValue: pct,
    };
  }
  const rawFixed = discountValue !== undefined ? discountValue : discount;
  const fixedVal = Math.max(0, Number(rawFixed) || 0);
  return {
    discountAmount: Math.min(subtotal, fixedVal),
    discountType: 'fixed',
    discountValue: fixedVal,
  };
};

export const getPublicOrderByNumber = async (req: Request, res: Response) => {
  try {
    let orderNum = (req.query.r as string) || (req.query.orderNumber as string) || req.params.orderNumber || (req.params as any)[0];

    if (!orderNum && req.url) {
      orderNum = req.url.replace(/^\/(public-receipt|public)\/?/, '').split('?')[0];
    }

    if (orderNum) {
      orderNum = decodeURIComponent(orderNum).replace(/^\/+/, '').trim();
    }

    if (!orderNum) {
      return res.status(400).json({ success: false, message: 'Order number is required' });
    }

    let order = await Order.findOne({ orderNumber: orderNum });
    if (!order) {
      order = await Order.findOne({ orderNumber: new RegExp('^' + orderNum.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i') });
    }
    if (!order) {
      const digits = orderNum.replace(/\D/g, '');
      if (digits) {
        order = await Order.findOne({ orderNumber: new RegExp(digits + '(/|$)') });
      }
    }

    if (!order) {
      return res.status(404).json({ success: false, message: 'Receipt not found' });
    }
    const payments = await Payment.find({ orderId: order._id }).sort({ paidAt: -1 });
    res.json({ success: true, order, payments });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getOrders = async (req: Request, res: Response) => {
  try {
    const { status, paymentStatus, search, dateFrom, dateTo, page = 1, limit = 20 } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    let query: any = {};

    if (status) {
      query.status = status;
    }

    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    if (search) {
      const searchRegex = new RegExp(search as string, 'i');
      query.$or = [
        { orderNumber: searchRegex },
        { 'customerSnapshot.name': searchRegex },
        { 'customerSnapshot.mobile': searchRegex },
      ];
    }

    if (dateFrom || dateTo) {
      query.orderDate = {};
      if (dateFrom) query.orderDate.$gte = new Date(dateFrom as string);
      if (dateTo) query.orderDate.$lte = new Date(dateTo as string);
    }

    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('customer', 'name mobile address email')
      .sort({ orderDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    res.json({
      success: true,
      orders,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getOrderById = async (req: Request, res: Response) => {
  try {
    const order = await Order.findById(req.params.id).populate('customer');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const payments = await Payment.find({ orderId: order._id }).sort({ paidAt: -1 });

    res.json({ success: true, order, payments });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createOrder = async (req: Request, res: Response) => {
  try {
    const {
      customerId,
      newCustomer,
      items,
      expectedDeliveryDate,
      discount,
      discountType,
      discountValue,
      taxPercent = 0,
      advancePaid = 0,
      paymentMethod = 'Pending',
      notes = '',
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one laundry item is required' });
    }

    let customerObj: any = null;

    const custData = newCustomer || req.body.customerSnapshot;

    if (customerId && mongoose.Types.ObjectId.isValid(customerId)) {
      customerObj = await Customer.findById(customerId);
    }
    
    if (!customerObj && custData && (custData.name || custData.mobile)) {
      const mob = custData.mobile || '9876543210';
      let existing = await Customer.findOne({ mobile: mob });
      if (existing) {
        customerObj = existing;
      } else {
        customerObj = new Customer({
          name: custData.name || 'Walk-in Customer',
          mobile: mob,
          address: custData.address || 'Local',
          email: custData.email || '',
        });
        await customerObj.save();
      }
    }

    if (!customerObj) {
      let existing = await Customer.findOne({ mobile: '9876543210' });
      if (existing) {
        customerObj = existing;
      } else {
        customerObj = new Customer({
          name: 'Walk-in Customer',
          mobile: '9876543210',
          address: 'Local Shop',
        });
        await customerObj.save();
      }
    }

    // Process items & subtotal
    const processedItems = items.map((item: any) => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.unitPrice) || 0;
      return {
        itemId: item.itemId ? String(item.itemId) : undefined,
        itemName: item.itemName || 'Laundry Item',
        serviceId: item.serviceId ? String(item.serviceId) : undefined,
        serviceName: item.serviceName || 'Wash & Press',
        quantity: qty,
        unitPrice: price,
        subtotal: qty * price,
      };
    });

    const subtotal = processedItems.reduce((acc: number, item: any) => acc + item.subtotal, 0);

    // Fall back to branch default discount if caller did not explicitly specify one
    let effectiveType = discountType;
    let effectiveValue = discountValue;
    let effectiveDiscount = discount;
    if (discount === undefined && discountType === undefined && discountValue === undefined) {
      const branchSetting = await Setting.findOne();
      if (branchSetting && Number(branchSetting.defaultDiscountValue || 0) > 0) {
        effectiveType = branchSetting.defaultDiscountType || 'percent';
        effectiveValue = Number(branchSetting.defaultDiscountValue || 0);
      }
    }

    const resolvedDisc = resolveOrderDiscount(subtotal, effectiveDiscount, effectiveType, effectiveValue);
    const disc = resolvedDisc.discountAmount;
    const taxPct = Number(taxPercent) || 0;
    const taxableAmount = Math.max(0, subtotal - disc);
    const taxAmount = (taxableAmount * taxPct) / 100;
    const totalAmount = Math.round(taxableAmount + taxAmount);

    const advPaid = Number(advancePaid) || 0;
    const remainingBalance = Math.max(0, totalAmount - advPaid);

    let paymentStatus: PaymentStatus = 'Pending';
    if (advPaid >= totalAmount) {
      paymentStatus = 'Paid';
    } else if (advPaid > 0) {
      paymentStatus = 'Partially Paid';
    }

    const orderNumber = await generateOrderNumber();

    // QR Content for digital receipt
    const qrData = JSON.stringify({
      orderNumber,
      customer: customerObj.name,
      mobile: customerObj.mobile,
      totalAmount,
      balance: remainingBalance,
    });
    const qrCodeUrl = await generateQRCodeDataUrl(qrData);

    const deliveryDate = expectedDeliveryDate
      ? new Date(expectedDeliveryDate)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

    const order = new Order({
      orderNumber,
      customer: customerObj._id,
      customerSnapshot: {
        name: customerObj.name,
        mobile: customerObj.mobile,
        address: customerObj.address,
        email: customerObj.email,
      },
      items: processedItems,
      status: 'Received',
      statusHistory: [
        {
          status: 'Received',
          timestamp: new Date(),
          note: 'Order created & received in shop',
        },
      ],
      orderDate: new Date(),
      expectedDeliveryDate: deliveryDate,
      discount: disc,
      discountType: resolvedDisc.discountType,
      discountValue: resolvedDisc.discountValue,
      taxPercent: taxPct,
      taxAmount,
      subtotal,
      totalAmount,
      advancePaid: advPaid,
      remainingBalance,
      paymentStatus,
      paymentMethod: advPaid > 0 ? paymentMethod : 'Pending',
      notes,
      qrCodeUrl,
    });

    await order.save();

    // Update Customer statistics
    customerObj.totalOrders += 1;
    customerObj.totalSpent += totalAmount;
    await customerObj.save();

    // Record initial payment if advance paid
    if (advPaid > 0) {
      const payment = new Payment({
        orderId: order._id,
        orderNumber: order.orderNumber,
        customerId: customerObj._id,
        customerName: customerObj.name,
        amount: advPaid,
        paymentMethod: paymentMethod === 'Pending' ? 'Cash' : paymentMethod,
        note: 'Advance Payment',
        paidAt: new Date(),
      });
      await payment.save();
    }

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      order,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateOrderStatus = async (req: Request, res: Response) => {
  try {
    const { status, note } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const validStatuses: OrderStatus[] = [
      'Received',
      'Washing',
      'Drying',
      'Ironing',
      'Packing',
      'Ready for Delivery',
      'Ready for Pickup',
      'Delivered',
      'Cancelled',
    ];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status' });
    }

    order.status = status;
    if (status.toLowerCase() === 'delivered') {
      order.deliveredAt = new Date();
    }

    order.statusHistory.push({
      status,
      timestamp: new Date(),
      note: note || `Status updated to ${status}`,
    });

    await order.save();

    res.json({
      success: true,
      message: `Order status updated to ${status}`,
      order,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getOrderPDF = async (req: Request, res: Response) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const setting = await Setting.findOne();
    const pdfBuffer = await generateInvoicePDFBuffer(order, setting);
    const fileName = `Invoice_${order.orderNumber.replace(/[\/\\]/g, '_')}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.send(pdfBuffer);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const recordOrderPayment = async (req: Request, res: Response) => {
  try {
    const { amount, paymentMethod, transactionId, note } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid positive payment amount' });
    }

    // 1. Guard against paying an already fully-paid order
    if (order.remainingBalance <= 0 || order.paymentStatus === 'Paid') {
      return res.status(400).json({
        success: false,
        message: `Order #${order.orderNumber} is already fully paid. No pending balance remaining.`,
      });
    }

    // 2. Guard against overpayment exceeding remaining balance
    if (payAmount > order.remainingBalance) {
      return res.status(400).json({
        success: false,
        message: `Payment amount (₹${payAmount}) cannot exceed remaining balance (₹${order.remainingBalance}).`,
      });
    }

    // 3. Debounce rapid duplicate submissions (within 60 seconds)
    const recentDuplicate = await Payment.findOne({
      orderId: order._id,
      amount: payAmount,
      paidAt: { $gte: new Date(Date.now() - 60000) },
    });
    if (recentDuplicate) {
      return res.status(400).json({
        success: false,
        message: 'A payment of this amount for this order was already recorded moments ago.',
      });
    }

    const newAdvance = Math.min(order.totalAmount, order.advancePaid + payAmount);
    order.advancePaid = newAdvance;
    order.remainingBalance = Math.max(0, order.totalAmount - newAdvance);

    if (order.remainingBalance === 0) {
      order.paymentStatus = 'Paid';
    } else {
      order.paymentStatus = 'Partially Paid';
    }
    order.paymentMethod = paymentMethod;

    await order.save();

    const payment = new Payment({
      orderId: order._id,
      orderNumber: order.orderNumber,
      customerId: order.customer,
      customerName: order.customerSnapshot.name,
      amount: payAmount,
      paymentMethod,
      transactionId: transactionId || '',
      note: note || 'Subsequent Payment',
      paidAt: new Date(),
    });
    await payment.save();

    res.json({
      success: true,
      message: 'Payment recorded successfully',
      order,
      payment,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteOrder = async (req: Request, res: Response) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    await Order.findByIdAndDelete(req.params.id);
    await Payment.deleteMany({ orderId: req.params.id });

    res.json({ success: true, message: 'Order deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateOrder = async (req: Request, res: Response) => {
  try {
    const { items, status, paymentStatus, paymentMethod, advancePaid, expectedDeliveryDate, notes, discount, discountType, discountValue, orderNumber } = req.body;
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    if (orderNumber) {
      order.orderNumber = orderNumber;
    }

    if (items && Array.isArray(items)) {
      const normalizedItems = items.map((item: any) => {
        const qty = Number(item.quantity) || 1;
        const unitP = item.unitPrice !== undefined ? Number(item.unitPrice) : Number(item.price || 0);
        const sub = item.subtotal !== undefined ? Number(item.subtotal) : unitP * qty;
        return {
          itemId: item.itemId || item.id || `item-${Date.now()}`,
          itemName: item.itemName || item.name || item.garmentName || 'Item',
          serviceId: item.serviceId || 'service',
          serviceName: item.serviceName || 'Wash & Iron',
          quantity: qty,
          unitPrice: unitP,
          subtotal: sub,
        };
      });

      const subtotal = normalizedItems.reduce((sum: number, item: any) => sum + item.subtotal, 0);
      const resolvedDisc = resolveOrderDiscount(
        subtotal,
        discount !== undefined ? discount : order.discount,
        discountType !== undefined ? discountType : order.discountType,
        discountValue !== undefined ? discountValue : order.discountValue
      );
      const taxable = Math.max(0, subtotal - resolvedDisc.discountAmount);
      const taxAmount = (taxable * (order.taxPercent || 0)) / 100;
      order.discount = resolvedDisc.discountAmount;
      order.discountType = resolvedDisc.discountType;
      order.discountValue = resolvedDisc.discountValue;
      order.subtotal = subtotal;
      order.taxAmount = taxAmount;
      order.totalAmount = Math.round(taxable + taxAmount);
      order.items = normalizedItems;
    } else if (discount !== undefined || discountType !== undefined || discountValue !== undefined) {
      const resolvedDisc = resolveOrderDiscount(
        order.subtotal,
        discount !== undefined ? discount : order.discount,
        discountType !== undefined ? discountType : order.discountType,
        discountValue !== undefined ? discountValue : order.discountValue
      );
      const taxable = Math.max(0, order.subtotal - resolvedDisc.discountAmount);
      const taxAmount = (taxable * (order.taxPercent || 0)) / 100;
      order.discount = resolvedDisc.discountAmount;
      order.discountType = resolvedDisc.discountType;
      order.discountValue = resolvedDisc.discountValue;
      order.taxAmount = taxAmount;
      order.totalAmount = Math.round(taxable + taxAmount);
    }

    if (status) order.status = status;
    if (paymentStatus) order.paymentStatus = paymentStatus;
    if (paymentMethod) order.paymentMethod = paymentMethod;
    if (advancePaid !== undefined) order.advancePaid = Number(advancePaid);
    if (expectedDeliveryDate) order.expectedDeliveryDate = new Date(expectedDeliveryDate);
    if (notes !== undefined) order.notes = notes;

    order.remainingBalance = Math.max(0, order.totalAmount - order.advancePaid);

    await order.save();

    res.json({
      success: true,
      message: 'Order updated successfully',
      order,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const fixOrder412 = async (req: Request, res: Response) => {
  try {
    const order = await Order.findOne({ orderNumber: /412/ });
    if (order) {
      const oldNum = order.orderNumber;
      order.orderNumber = 'ORD-1/26';
      await order.save();
      return res.json({ success: true, message: `Successfully updated ${oldNum} to ORD-1/26`, order });
    }
    res.json({ success: true, message: 'No order with 412 found' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const fixDuplicatePayments = async (req: Request, res: Response) => {
  try {
    const allPayments = await Payment.find().sort({ paidAt: 1 }).lean();
    const paymentsByOrder: { [key: string]: any[] } = {};

    allPayments.forEach((p: any) => {
      const key = (p.orderNumber || p.orderId?.toString() || '').trim();
      if (!key) return;
      if (!paymentsByOrder[key]) paymentsByOrder[key] = [];
      paymentsByOrder[key].push(p);
    });

    const deletedIds: any[] = [];
    const fixedOrders: any[] = [];

    for (const orderKey of Object.keys(paymentsByOrder)) {
      const list = paymentsByOrder[orderKey];
      if (list.length <= 1) continue;

      const seen: any[] = [];
      for (const p of list) {
        const isDupe = seen.some((s) => {
          const sameAmount = Number(s.amount) === Number(p.amount);
          const timeDiff = Math.abs(
            new Date(p.paidAt || p.createdAt).getTime() - new Date(s.paidAt || s.createdAt).getTime()
          );
          return sameAmount && timeDiff < 5 * 60 * 1000;
        });

        if (isDupe) {
          deletedIds.push(p._id);
        } else {
          seen.push(p);
        }
      }

      const order = await Order.findOne({
        $or: [{ orderNumber: orderKey }, { orderNumber: orderKey.replace(/^#/, '') }],
      });
      if (order) {
        const validSum = seen.reduce((sum, sp) => sum + Number(sp.amount || 0), 0);
        if (order.advancePaid > validSum || order.advancePaid > order.totalAmount) {
          order.advancePaid = Math.min(order.totalAmount, validSum);
          order.remainingBalance = Math.max(0, order.totalAmount - order.advancePaid);
          if (order.remainingBalance === 0) {
            order.paymentStatus = 'Paid';
          }
          await order.save();
          fixedOrders.push({
            orderNumber: order.orderNumber,
            totalAmount: order.totalAmount,
            fixedAdvancePaid: order.advancePaid,
          });
        }
      }
    }

    if (deletedIds.length > 0) {
      await Payment.deleteMany({ _id: { $in: deletedIds } });
    }

    return res.json({
      success: true,
      message: `Cleaned up ${deletedIds.length} duplicate payment records across ${fixedOrders.length} orders.`,
      deletedCount: deletedIds.length,
      fixedOrders,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
};
